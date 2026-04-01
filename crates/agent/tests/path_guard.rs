use std::path::PathBuf;

use onekey_files_agent::path_guard::{ensure_allowed_path, normalize_path_lossy};
use onekey_files_common::ErrorCode;

#[test]
fn normalize_relative_path_into_absolute_path() {
    let normalized = normalize_path_lossy(PathBuf::from("./src/../src"));
    assert!(normalized.is_absolute());
}

#[test]
fn rejects_path_outside_roots() {
    let root = normalize_path_lossy(PathBuf::from("/tmp/onekey-root"));
    let error = ensure_allowed_path("/etc/passwd", &[root]).expect_err("must reject");
    assert_eq!(error.code, ErrorCode::InvalidPath);
}
