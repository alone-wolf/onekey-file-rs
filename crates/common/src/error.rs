use serde::{Deserialize, Serialize};
use thiserror::Error;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum ErrorCode {
    AgentOffline,
    Unauthorized,
    InvalidToken,
    TokenExpired,
    AgentUnauthorized,
    InvalidConfiguration,
    InvalidPath,
    FileNotFound,
    PermissionDenied,
    AlreadyExists,
    NotADirectory,
    NotAFile,
    TransferAborted,
    UnsupportedOperation,
    InvalidRequest,
    Timeout,
    InternalError,
}

#[derive(Debug, Clone, Serialize, Deserialize, Error, PartialEq, Eq)]
#[error("{code:?}: {message}")]
pub struct ApiError {
    pub code: ErrorCode,
    pub message: String,
    pub request_id: Option<Uuid>,
    pub task_id: Option<String>,
}

impl ApiError {
    pub fn new(code: ErrorCode, message: impl Into<String>) -> Self {
        Self {
            code,
            message: message.into(),
            request_id: None,
            task_id: None,
        }
    }

    pub fn with_request_id(mut self, request_id: Uuid) -> Self {
        self.request_id = Some(request_id);
        self
    }

    pub fn with_task_id(mut self, task_id: impl Into<String>) -> Self {
        self.task_id = Some(task_id.into());
        self
    }
}

pub type Result<T> = std::result::Result<T, ApiError>;
