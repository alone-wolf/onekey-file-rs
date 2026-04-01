use std::{
    fs::{self, File},
    io::{Read, Write},
    path::{Path, PathBuf},
};

use onekey_files_common::{ApiError, ErrorCode, Result};
use walkdir::WalkDir;
use zip::{CompressionMethod, ZipArchive, ZipWriter, write::FileOptions};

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
    let mut zip = ZipWriter::new(file);
    let options = FileOptions::default().compression_method(CompressionMethod::Deflated);

    for source in source_paths {
        let source = ensure_allowed_path(source, roots)?;
        if source.is_file() {
            write_file_entry(
                &mut zip,
                &source,
                source.file_name().unwrap().to_string_lossy().as_ref(),
                options,
            )?;
        } else if source.is_dir() {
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
                    zip.add_directory(format!("{name}/"), options)
                        .map_err(io_error)?;
                } else {
                    write_file_entry(&mut zip, path, &name, options)?;
                }
            }
        } else {
            return Err(ApiError::new(
                ErrorCode::FileNotFound,
                format!("source does not exist: {}", source.display()),
            ));
        }
    }

    zip.finish().map_err(io_error)?;
    Ok(())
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

fn write_file_entry(
    zip: &mut ZipWriter<File>,
    source: &Path,
    name: &str,
    options: FileOptions,
) -> Result<()> {
    zip.start_file(name.replace('\\', "/"), options)
        .map_err(io_error)?;
    let mut input = File::open(source).map_err(io_error)?;
    let mut buffer = Vec::new();
    input.read_to_end(&mut buffer).map_err(io_error)?;
    zip.write_all(&buffer).map_err(io_error)?;
    Ok(())
}

fn io_error(error: impl std::fmt::Display) -> ApiError {
    ApiError::new(ErrorCode::InternalError, error.to_string())
}
