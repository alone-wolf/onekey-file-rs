use std::{
    fs::{self, File},
    io::{Read, Write},
    path::{Path, PathBuf},
};

use crc32fast::Hasher;
use flate2::{Compression, write::DeflateEncoder};
use onekey_files_common::{ApiError, ErrorCode, Result};
use walkdir::WalkDir;
use zip::ZipArchive;

use crate::path_guard::{ensure_allowed_path, normalize_path_lossy};

pub fn zip_paths(
    roots: &[PathBuf],
    source_paths: &[String],
    target_path: &str,
    overwrite: bool,
) -> Result<()> {
    let target = ensure_allowed_path(target_path, roots)?;
    if target.exists() && !overwrite {
        return Err(ApiError::new(
            ErrorCode::AlreadyExists,
            format!("archive already exists: {}", target.display()),
        ));
    }

    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent).map_err(io_error)?;
    }

    let file = File::create(&target).map_err(io_error)?;
    write_zip_stream(file, roots, source_paths)
}

pub fn write_zip_stream<W: Write>(
    writer: W,
    roots: &[PathBuf],
    source_paths: &[String],
) -> Result<()> {
    let sources = resolve_source_paths(roots, source_paths)?;
    let mut writer = CountingWriter::new(writer);
    let mut entries = Vec::new();

    for source in sources {
        if source.is_file() {
            let name = source
                .file_name()
                .map(|value| value.to_string_lossy().to_string())
                .unwrap_or_else(|| "file".to_string());
            write_file_entry(&mut writer, &source, &name, &mut entries)?;
            continue;
        }

        let base_name = source
            .file_name()
            .map(|name| name.to_string_lossy().to_string())
            .unwrap_or_else(|| "root".to_string());
        for entry in WalkDir::new(&source) {
            let entry = entry
                .map_err(|error| ApiError::new(ErrorCode::InternalError, error.to_string()))?;
            let path = entry.path();
            let relative = path.strip_prefix(&source).map_err(io_error)?;
            let name = if relative.as_os_str().is_empty() {
                base_name.clone()
            } else {
                format!("{base_name}/{}", relative.to_string_lossy())
            };

            if path.is_dir() {
                write_directory_entry(&mut writer, &name, &mut entries)?;
            } else {
                write_file_entry(&mut writer, path, &name, &mut entries)?;
            }
        }
    }

    let central_directory_offset = writer.position();
    for entry in &entries {
        entry.write_central_directory(&mut writer)?;
    }
    let central_directory_size = writer.position() - central_directory_offset;
    write_end_of_central_directory(
        &mut writer,
        entries.len(),
        central_directory_size,
        central_directory_offset,
    )?;
    writer.flush().map_err(io_error)
}

pub fn unzip_archive(
    roots: &[PathBuf],
    archive_path: &str,
    target_dir: &str,
    overwrite: bool,
) -> Result<()> {
    let archive_path = ensure_allowed_path(archive_path, roots)?;
    let target_dir = ensure_allowed_path(target_dir, roots)?;
    fs::create_dir_all(&target_dir).map_err(io_error)?;

    let file = File::open(&archive_path).map_err(io_error)?;
    let mut archive = ZipArchive::new(file).map_err(io_error)?;
    for index in 0..archive.len() {
        let mut entry = archive.by_index(index).map_err(io_error)?;
        let enclosed = entry.enclosed_name().ok_or_else(|| {
            ApiError::new(
                ErrorCode::InvalidPath,
                format!("zip entry has unsafe path: {}", entry.name()),
            )
        })?;
        let output_path = normalize_path_lossy(target_dir.join(enclosed));
        if !output_path.starts_with(&target_dir) {
            return Err(ApiError::new(
                ErrorCode::InvalidPath,
                format!("zip entry escaped target dir: {}", entry.name()),
            ));
        }

        if entry.is_dir() {
            fs::create_dir_all(&output_path).map_err(io_error)?;
            continue;
        }

        if output_path.exists() && !overwrite {
            return Err(ApiError::new(
                ErrorCode::AlreadyExists,
                format!("target exists: {}", output_path.display()),
            ));
        }

        if let Some(parent) = output_path.parent() {
            fs::create_dir_all(parent).map_err(io_error)?;
        }
        let mut output = File::create(&output_path).map_err(io_error)?;
        std::io::copy(&mut entry, &mut output).map_err(io_error)?;
        output.flush().map_err(io_error)?;
    }
    Ok(())
}

fn resolve_source_paths(roots: &[PathBuf], source_paths: &[String]) -> Result<Vec<PathBuf>> {
    if source_paths.is_empty() {
        return Err(ApiError::new(
            ErrorCode::InvalidRequest,
            "source_paths cannot be empty",
        ));
    }

    let mut resolved = Vec::with_capacity(source_paths.len());
    for source in source_paths {
        let path = ensure_allowed_path(source, roots)?;
        if path.is_file() || path.is_dir() {
            resolved.push(path);
            continue;
        }

        return Err(ApiError::new(
            ErrorCode::FileNotFound,
            format!("source does not exist: {}", path.display()),
        ));
    }
    Ok(resolved)
}

pub fn validate_zip_sources(roots: &[PathBuf], source_paths: &[String]) -> Result<()> {
    resolve_source_paths(roots, source_paths).map(|_| ())
}

fn write_directory_entry<W: Write>(
    writer: &mut CountingWriter<W>,
    name: &str,
    entries: &mut Vec<CentralDirectoryEntry>,
) -> Result<()> {
    let entry_name = directory_entry_name(name);
    let entry_name_bytes = entry_name.as_bytes();
    let local_header_offset = to_u32(writer.position(), "local header offset")?;
    write_local_file_header(
        writer,
        entry_name_bytes,
        0,
        CompressionMethod::Stored,
        0,
        0,
        0,
    )?;

    entries.push(CentralDirectoryEntry {
        name: entry_name,
        flags: UTF8_FLAG,
        compression_method: CompressionMethod::Stored,
        crc32: 0,
        compressed_size: 0,
        uncompressed_size: 0,
        local_header_offset,
        external_attributes: directory_external_attributes(),
    });
    Ok(())
}

fn write_file_entry<W: Write>(
    writer: &mut CountingWriter<W>,
    source: &Path,
    name: &str,
    entries: &mut Vec<CentralDirectoryEntry>,
) -> Result<()> {
    let entry_name = normalize_entry_name(name);
    let entry_name_bytes = entry_name.as_bytes();
    let local_header_offset = to_u32(writer.position(), "local header offset")?;
    write_local_file_header(
        writer,
        entry_name_bytes,
        UTF8_FLAG | DATA_DESCRIPTOR_FLAG,
        CompressionMethod::Deflated,
        0,
        0,
        0,
    )?;

    let data_start = writer.position();
    let mut input = File::open(source).map_err(io_error)?;
    let mut encoder = DeflateEncoder::new(writer, Compression::default());
    let mut hasher = Hasher::new();
    let mut buffer = [0_u8; 16 * 1024];
    let mut uncompressed_size = 0_u64;

    loop {
        let size = input.read(&mut buffer).map_err(io_error)?;
        if size == 0 {
            break;
        }

        let chunk = &buffer[..size];
        hasher.update(chunk);
        encoder.write_all(chunk).map_err(io_error)?;
        uncompressed_size = uncompressed_size
            .checked_add(size as u64)
            .ok_or_else(|| ApiError::new(ErrorCode::InternalError, "file too large"))?;
    }

    let writer = encoder.finish().map_err(io_error)?;
    let compressed_size = writer.position() - data_start;
    let crc32 = hasher.finalize();
    write_data_descriptor(writer, crc32, compressed_size, uncompressed_size)?;
    entries.push(CentralDirectoryEntry {
        name: entry_name,
        flags: UTF8_FLAG | DATA_DESCRIPTOR_FLAG,
        compression_method: CompressionMethod::Deflated,
        crc32,
        compressed_size: to_u32(compressed_size, "compressed size")?,
        uncompressed_size: to_u32(uncompressed_size, "uncompressed size")?,
        local_header_offset,
        external_attributes: file_external_attributes(source),
    });
    Ok(())
}

fn io_error(error: impl std::fmt::Display) -> ApiError {
    ApiError::new(ErrorCode::InternalError, error.to_string())
}

const LOCAL_FILE_HEADER_SIGNATURE: u32 = 0x0403_4b50;
const CENTRAL_DIRECTORY_HEADER_SIGNATURE: u32 = 0x0201_4b50;
const END_OF_CENTRAL_DIRECTORY_SIGNATURE: u32 = 0x0605_4b50;
const DATA_DESCRIPTOR_SIGNATURE: u32 = 0x0807_4b50;
const VERSION_NEEDED: u16 = 20;
const VERSION_MADE_BY: u16 = 20;
const UTF8_FLAG: u16 = 1 << 11;
const DATA_DESCRIPTOR_FLAG: u16 = 1 << 3;
const DOS_TIME: u16 = 0;
const DOS_DATE: u16 = (1 << 5) | 1;

#[derive(Copy, Clone)]
enum CompressionMethod {
    Stored = 0,
    Deflated = 8,
}

struct CountingWriter<W: Write> {
    inner: W,
    written: u64,
}

impl<W: Write> CountingWriter<W> {
    fn new(inner: W) -> Self {
        Self { inner, written: 0 }
    }

    fn position(&self) -> u64 {
        self.written
    }
}

impl<W: Write> Write for CountingWriter<W> {
    fn write(&mut self, buf: &[u8]) -> std::io::Result<usize> {
        let written = self.inner.write(buf)?;
        self.written += written as u64;
        Ok(written)
    }

    fn flush(&mut self) -> std::io::Result<()> {
        self.inner.flush()
    }
}

struct CentralDirectoryEntry {
    name: String,
    flags: u16,
    compression_method: CompressionMethod,
    crc32: u32,
    compressed_size: u32,
    uncompressed_size: u32,
    local_header_offset: u32,
    external_attributes: u32,
}

impl CentralDirectoryEntry {
    fn write_central_directory<W: Write>(&self, writer: &mut CountingWriter<W>) -> Result<()> {
        let name_bytes = self.name.as_bytes();
        write_u32(writer, CENTRAL_DIRECTORY_HEADER_SIGNATURE)?;
        write_u16(writer, VERSION_MADE_BY)?;
        write_u16(writer, VERSION_NEEDED)?;
        write_u16(writer, self.flags)?;
        write_u16(writer, self.compression_method as u16)?;
        write_u16(writer, DOS_TIME)?;
        write_u16(writer, DOS_DATE)?;
        write_u32(writer, self.crc32)?;
        write_u32(writer, self.compressed_size)?;
        write_u32(writer, self.uncompressed_size)?;
        write_u16(writer, to_u16(name_bytes.len(), "file name length")?)?;
        write_u16(writer, 0)?;
        write_u16(writer, 0)?;
        write_u16(writer, 0)?;
        write_u16(writer, 0)?;
        write_u32(writer, self.external_attributes)?;
        write_u32(writer, self.local_header_offset)?;
        writer.write_all(name_bytes).map_err(io_error)
    }
}

fn write_local_file_header<W: Write>(
    writer: &mut CountingWriter<W>,
    name_bytes: &[u8],
    flags: u16,
    compression_method: CompressionMethod,
    crc32: u32,
    compressed_size: u32,
    uncompressed_size: u32,
) -> Result<()> {
    write_u32(writer, LOCAL_FILE_HEADER_SIGNATURE)?;
    write_u16(writer, VERSION_NEEDED)?;
    write_u16(writer, flags)?;
    write_u16(writer, compression_method as u16)?;
    write_u16(writer, DOS_TIME)?;
    write_u16(writer, DOS_DATE)?;
    write_u32(writer, crc32)?;
    write_u32(writer, compressed_size)?;
    write_u32(writer, uncompressed_size)?;
    write_u16(writer, to_u16(name_bytes.len(), "file name length")?)?;
    write_u16(writer, 0)?;
    writer.write_all(name_bytes).map_err(io_error)
}

fn write_data_descriptor<W: Write>(
    writer: &mut CountingWriter<W>,
    crc32: u32,
    compressed_size: u64,
    uncompressed_size: u64,
) -> Result<()> {
    write_u32(writer, DATA_DESCRIPTOR_SIGNATURE)?;
    write_u32(writer, crc32)?;
    write_u32(writer, to_u32(compressed_size, "compressed size")?)?;
    write_u32(writer, to_u32(uncompressed_size, "uncompressed size")?)?;
    Ok(())
}

fn write_end_of_central_directory<W: Write>(
    writer: &mut CountingWriter<W>,
    entry_count: usize,
    central_directory_size: u64,
    central_directory_offset: u64,
) -> Result<()> {
    write_u32(writer, END_OF_CENTRAL_DIRECTORY_SIGNATURE)?;
    write_u16(writer, 0)?;
    write_u16(writer, 0)?;
    write_u16(writer, to_u16(entry_count, "entry count")?)?;
    write_u16(writer, to_u16(entry_count, "entry count")?)?;
    write_u32(
        writer,
        to_u32(central_directory_size, "central directory size")?,
    )?;
    write_u32(
        writer,
        to_u32(central_directory_offset, "central directory offset")?,
    )?;
    write_u16(writer, 0)?;
    Ok(())
}

fn write_u16<W: Write>(writer: &mut CountingWriter<W>, value: u16) -> Result<()> {
    writer.write_all(&value.to_le_bytes()).map_err(io_error)
}

fn write_u32<W: Write>(writer: &mut CountingWriter<W>, value: u32) -> Result<()> {
    writer.write_all(&value.to_le_bytes()).map_err(io_error)
}

fn normalize_entry_name(name: &str) -> String {
    name.replace('\\', "/")
}

fn directory_entry_name(name: &str) -> String {
    let normalized = normalize_entry_name(name);
    if normalized.ends_with('/') {
        normalized
    } else {
        format!("{normalized}/")
    }
}

fn file_external_attributes(path: &Path) -> u32 {
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;

        if let Ok(metadata) = fs::metadata(path) {
            return metadata.permissions().mode() << 16;
        }
    }

    0
}

fn directory_external_attributes() -> u32 {
    #[cfg(unix)]
    {
        return (0o40755_u32 << 16) | 0x10;
    }

    #[allow(unreachable_code)]
    0x10
}

fn to_u16(value: impl TryInto<u16>, label: &str) -> Result<u16> {
    value.try_into().map_err(|_| {
        ApiError::new(
            ErrorCode::InternalError,
            format!("{label} exceeded zip32 limits"),
        )
    })
}

fn to_u32(value: impl TryInto<u32>, label: &str) -> Result<u32> {
    value.try_into().map_err(|_| {
        ApiError::new(
            ErrorCode::InternalError,
            format!("{label} exceeded zip32 limits"),
        )
    })
}
