pub mod auth;
pub mod error;
pub mod logging;
pub mod model;
pub mod protocol;
pub mod task;

pub use auth::{AppAuthConfig, AppConfigResponse, CurrentUser, EventAuthMessage, LoginResponse};
pub use error::{ApiError, ErrorCode, Result};
pub use model::{
    AgentNode, AgentStatus, Endpoint, FileEntry, FileEntryType, FileTask, ManagedRoot, TaskSummary,
    TransferDirection, TransferSession,
};
pub use protocol::{Envelope, TransferChunk, kinds};
pub use task::{
    AgentAuthPayload, AgentRegisterPayload, CopyRequest, DeleteRequest, DownloadAcceptResponse,
    DownloadStartRequest, DownloadZipRequest, FileListRequest, FileListResponse, FileNameMatchMode,
    FileOperationResponse, FileSearchRequest, FileSearchResponse, FileStatRequest,
    FileStatResponse, HashRequest, HashResponse, HeartbeatPayload, MkdirRequest, MoveRequest,
    RenameRequest, StreamingZipDownloadAcceptResponse, StreamingZipDownloadStartRequest,
    TaskErrorPayload, TaskStatusPayload, TaskStatusValue, TransferProgressPayload, UnzipRequest,
    UploadEndRequest, UploadStartRequest, ZipRequest,
};
