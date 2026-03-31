use std::{
    path::{Component, Path, PathBuf},
    time::SystemTime,
};

use onekey_files_common::{ApiError, ErrorCode, Result};

pub fn normalize_path_lossy(path: PathBuf) -> PathBuf {
    let base = if path.is_absolute() {
        path
    } else {
        std::env::current_dir()
            .unwrap_or_else(|_| PathBuf::from("."))
            .join(path)
    };
    clean_path(&base)
}

pub fn ensure_allowed_path(raw: &str, roots: &[PathBuf]) -> Result<PathBuf> {
    let candidate = normalize_path_lossy(PathBuf::from(raw));
    if roots.iter().any(|root| candidate.starts_with(root)) {
        Ok(candidate)
    } else {
        Err(ApiError::new(
            ErrorCode::InvalidPath,
            format!("path is outside allowed roots: {raw}"),
        ))
    }
}

pub fn parent_or_self(path: &Path) -> &Path {
    path.parent().unwrap_or(path)
}

pub fn modified_at(metadata: &std::fs::Metadata) -> Option<time::OffsetDateTime> {
    metadata
        .modified()
        .ok()
        .and_then(system_time_to_offset_datetime)
}

fn system_time_to_offset_datetime(system_time: SystemTime) -> Option<time::OffsetDateTime> {
    let duration = system_time.duration_since(SystemTime::UNIX_EPOCH).ok()?;
    time::OffsetDateTime::from_unix_timestamp(duration.as_secs() as i64).ok()
}

fn clean_path(path: &Path) -> PathBuf {
    let mut cleaned = PathBuf::new();
    for component in path.components() {
        match component {
            Component::Prefix(prefix) => cleaned.push(prefix.as_os_str()),
            Component::RootDir => cleaned.push(Path::new("/")),
            Component::CurDir => {}
            Component::ParentDir => {
                cleaned.pop();
            }
            Component::Normal(value) => cleaned.push(value),
        }
    }
    cleaned
}
