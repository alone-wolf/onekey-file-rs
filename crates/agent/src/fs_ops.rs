use std::{
    fs::File,
    io::ErrorKind,
    path::{Path, PathBuf},
};

use md5::Md5;
use onekey_files_common::{
    ApiError, DeleteRequest, ErrorCode, FileEntry, FileEntryType, FileListRequest,
    FileListResponse, FileOperationResponse, FileStatRequest, FileStatResponse, HashRequest,
    HashResponse, MkdirRequest, MoveRequest, RenameRequest, Result,
};
use sha1::Sha1;
use sha2::{Digest, Sha256, Sha512};
use time::OffsetDateTime;
use tokio::fs;
use walkdir::WalkDir;

use crate::path_guard::{ensure_allowed_path, modified_at, parent_or_self};

struct PreparedHashRequest {
    path: PathBuf,
    display_path: String,
    algorithm: String,
    size: u64,
}

pub async fn list_dir(roots: &[PathBuf], request: FileListRequest) -> Result<FileListResponse> {
    let path = ensure_allowed_path(&request.path, roots)?;
    let metadata = fs::metadata(&path).await.map_err(map_io_error)?;
    if !metadata.is_dir() {
        return Err(ApiError::new(
            ErrorCode::NotADirectory,
            format!("not a directory: {}", path.display()),
        ));
    }

    let mut entries = fs::read_dir(&path).await.map_err(map_io_error)?;
    let mut items = Vec::new();
    while let Some(entry) = entries.next_entry().await.map_err(map_io_error)? {
        items.push(file_entry(entry.path()).await?);
    }
    items.sort_by(|a, b| a.name.cmp(&b.name));

    Ok(FileListResponse {
        path: path.to_string_lossy().to_string(),
        parent_path: path
            .parent()
            .map(|parent| parent.to_string_lossy().to_string()),
        entries: items,
        agent_time: OffsetDateTime::now_utc(),
    })
}

pub async fn stat_path(roots: &[PathBuf], request: FileStatRequest) -> Result<FileStatResponse> {
    let path = ensure_allowed_path(&request.path, roots)?;
    Ok(FileStatResponse {
        entry: file_entry(path).await?,
    })
}

pub async fn mkdir(roots: &[PathBuf], request: MkdirRequest) -> Result<FileOperationResponse> {
    let path = ensure_allowed_path(&request.path, roots)?;
    fs::create_dir_all(&path).await.map_err(map_io_error)?;
    Ok(FileOperationResponse {
        path: Some(path.to_string_lossy().to_string()),
        message: "directory created".to_string(),
    })
}

pub async fn rename(roots: &[PathBuf], request: RenameRequest) -> Result<FileOperationResponse> {
    let path = ensure_allowed_path(&request.path, roots)?;
    let parent = parent_or_self(&path);
    let destination = parent.join(request.new_name);
    move_impl(
        roots,
        MoveRequest {
            src_path: path.to_string_lossy().to_string(),
            dst_path: destination.to_string_lossy().to_string(),
            overwrite: request.overwrite,
        },
    )
    .await
}

pub async fn move_path(roots: &[PathBuf], request: MoveRequest) -> Result<FileOperationResponse> {
    move_impl(roots, request).await
}

pub async fn delete_path(
    roots: &[PathBuf],
    request: DeleteRequest,
) -> Result<FileOperationResponse> {
    let path = ensure_allowed_path(&request.path, roots)?;
    let metadata = fs::metadata(&path).await.map_err(map_io_error)?;
    if metadata.is_dir() {
        if request.recursive {
            fs::remove_dir_all(&path).await.map_err(map_io_error)?;
        } else {
            fs::remove_dir(&path).await.map_err(map_io_error)?;
        }
    } else {
        fs::remove_file(&path).await.map_err(map_io_error)?;
    }

    Ok(FileOperationResponse {
        path: Some(path.to_string_lossy().to_string()),
        message: "path deleted".to_string(),
    })
}

pub async fn hash_file_task(roots: &[PathBuf], request: HashRequest) -> Result<HashResponse> {
    let prepared = prepare_hash_request(roots, &request).await?;
    tokio::task::spawn_blocking(move || compute_hash_blocking(prepared))
        .await
        .map_err(|error| ApiError::new(ErrorCode::InternalError, error.to_string()))?
}

async fn prepare_hash_request(
    roots: &[PathBuf],
    request: &HashRequest,
) -> Result<PreparedHashRequest> {
    let path = ensure_allowed_path(&request.path, roots)?;
    let metadata = fs::metadata(&path).await.map_err(map_io_error)?;
    if !metadata.is_file() {
        return Err(ApiError::new(
            ErrorCode::NotAFile,
            format!("not a file: {}", path.display()),
        ));
    }

    Ok(PreparedHashRequest {
        display_path: path.to_string_lossy().to_string(),
        path,
        algorithm: canonical_hash_algorithm(&request.algorithm)?.to_string(),
        size: metadata.len(),
    })
}

fn map_io_error(error: std::io::Error) -> ApiError {
    let code = match error.kind() {
        ErrorKind::NotFound => ErrorCode::FileNotFound,
        ErrorKind::PermissionDenied => ErrorCode::PermissionDenied,
        ErrorKind::AlreadyExists => ErrorCode::AlreadyExists,
        _ => ErrorCode::InternalError,
    };
    ApiError::new(code, error.to_string())
}

fn compute_hash_blocking(request: PreparedHashRequest) -> Result<HashResponse> {
    let digest = match request.algorithm.as_str() {
        "md5" => hash_with_blocking::<Md5>(&request.path)?,
        "sha1" => hash_with_blocking::<Sha1>(&request.path)?,
        "sha256" => hash_with_blocking::<Sha256>(&request.path)?,
        "sha512" => hash_with_blocking::<Sha512>(&request.path)?,
        _ => {
            return Err(ApiError::new(
                ErrorCode::UnsupportedOperation,
                format!("unsupported hash algorithm: {}", request.algorithm),
            ));
        }
    };

    Ok(HashResponse {
        path: request.display_path,
        algorithm: request.algorithm,
        digest,
        size: request.size,
    })
}

fn hash_with_blocking<D>(path: &Path) -> Result<String>
where
    D: Digest + Default,
{
    let mut file = File::open(path).map_err(map_io_error)?;
    let mut hasher = D::new();
    let mut buffer = [0_u8; 16 * 1024];

    loop {
        let size = std::io::Read::read(&mut file, &mut buffer).map_err(map_io_error)?;
        if size == 0 {
            break;
        }
        hasher.update(&buffer[..size]);
    }

    Ok(hex::encode(hasher.finalize()))
}

fn canonical_hash_algorithm(algorithm: &str) -> Result<&'static str> {
    match algorithm.trim().to_ascii_lowercase().as_str() {
        "md5" => Ok("md5"),
        "sha1" => Ok("sha1"),
        "sha256" => Ok("sha256"),
        "sha512" => Ok("sha512"),
        _ => Err(ApiError::new(
            ErrorCode::UnsupportedOperation,
            format!("unsupported hash algorithm: {algorithm}"),
        )),
    }
}

async fn file_entry(path: PathBuf) -> Result<FileEntry> {
    let metadata = fs::symlink_metadata(&path).await.map_err(map_io_error)?;
    let file_type = if metadata.file_type().is_dir() {
        FileEntryType::Directory
    } else if metadata.file_type().is_file() {
        FileEntryType::File
    } else if metadata.file_type().is_symlink() {
        FileEntryType::Symlink
    } else {
        FileEntryType::Other
    };

    Ok(FileEntry {
        path: path.to_string_lossy().to_string(),
        name: path
            .file_name()
            .map(|value| value.to_string_lossy().to_string())
            .unwrap_or_else(|| path.to_string_lossy().to_string()),
        file_type,
        size: metadata.len(),
        modified_at: modified_at(&metadata),
        readonly: metadata.permissions().readonly(),
    })
}

async fn move_impl(roots: &[PathBuf], request: MoveRequest) -> Result<FileOperationResponse> {
    let source = ensure_allowed_path(&request.src_path, roots)?;
    let destination = ensure_allowed_path(&request.dst_path, roots)?;

    if destination.exists() && !request.overwrite {
        return Err(ApiError::new(
            ErrorCode::AlreadyExists,
            format!("destination exists: {}", destination.display()),
        ));
    }

    if source.is_dir() && destination.starts_with(&source) {
        return Err(ApiError::new(
            ErrorCode::InvalidPath,
            "cannot move a directory into its own child",
        ));
    }

    if let Some(parent) = destination.parent() {
        fs::create_dir_all(parent).await.map_err(map_io_error)?;
    }

    if request.overwrite && destination.exists() {
        if destination.is_dir() {
            fs::remove_dir_all(&destination)
                .await
                .map_err(map_io_error)?;
        } else {
            fs::remove_file(&destination).await.map_err(map_io_error)?;
        }
    }

    match fs::rename(&source, &destination).await {
        Ok(_) => {}
        Err(_) => {
            copy_and_remove(&source, &destination).await?;
        }
    }

    Ok(FileOperationResponse {
        path: Some(destination.to_string_lossy().to_string()),
        message: "path moved".to_string(),
    })
}

async fn copy_and_remove(source: &Path, destination: &Path) -> Result<()> {
    let source = source.to_path_buf();
    let destination = destination.to_path_buf();
    tokio::task::spawn_blocking(move || -> Result<()> {
        if source.is_dir() {
            for entry in WalkDir::new(&source) {
                let entry = entry
                    .map_err(|error| ApiError::new(ErrorCode::InternalError, error.to_string()))?;
                let path = entry.path();
                let relative = path
                    .strip_prefix(&source)
                    .map_err(|error| ApiError::new(ErrorCode::InternalError, error.to_string()))?;
                let target = destination.join(relative);
                if path.is_dir() {
                    std::fs::create_dir_all(&target).map_err(|error| {
                        ApiError::new(ErrorCode::InternalError, error.to_string())
                    })?;
                } else {
                    if let Some(parent) = target.parent() {
                        std::fs::create_dir_all(parent).map_err(|error| {
                            ApiError::new(ErrorCode::InternalError, error.to_string())
                        })?;
                    }
                    std::fs::copy(path, &target).map_err(|error| {
                        ApiError::new(ErrorCode::InternalError, error.to_string())
                    })?;
                }
            }
            std::fs::remove_dir_all(&source)
                .map_err(|error| ApiError::new(ErrorCode::InternalError, error.to_string()))?;
        } else {
            std::fs::copy(&source, &destination)
                .map_err(|error| ApiError::new(ErrorCode::InternalError, error.to_string()))?;
            std::fs::remove_file(&source)
                .map_err(|error| ApiError::new(ErrorCode::InternalError, error.to_string()))?;
        }
        Ok(())
    })
    .await
    .map_err(|error| ApiError::new(ErrorCode::InternalError, error.to_string()))?
}
