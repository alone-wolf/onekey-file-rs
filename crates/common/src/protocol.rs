use serde::{Deserialize, Serialize};
use serde_json::Value;
use uuid::Uuid;

use crate::Endpoint;

pub mod kinds {
    pub const AGENT_REGISTER: &str = "agent.register";
    pub const SERVER_REGISTER_ACK: &str = "server.register_ack";
    pub const AGENT_HEARTBEAT: &str = "agent.heartbeat";
    pub const SERVER_HEARTBEAT_ACK: &str = "server.heartbeat_ack";
    pub const AGENT_STATUS_CHANGED: &str = "agent.status.changed";
    pub const FILE_LIST_REQUEST: &str = "file.list.request";
    pub const FILE_LIST_RESPONSE: &str = "file.list.response";
    pub const FILE_SEARCH_REQUEST: &str = "file.search.request";
    pub const FILE_SEARCH_RESPONSE: &str = "file.search.response";
    pub const FILE_STAT_REQUEST: &str = "file.stat.request";
    pub const FILE_STAT_RESPONSE: &str = "file.stat.response";
    pub const FILE_MKDIR_REQUEST: &str = "file.mkdir.request";
    pub const FILE_MKDIR_RESPONSE: &str = "file.mkdir.response";
    pub const FILE_RENAME_REQUEST: &str = "file.rename.request";
    pub const FILE_RENAME_RESPONSE: &str = "file.rename.response";
    pub const FILE_MOVE_REQUEST: &str = "file.move.request";
    pub const FILE_MOVE_RESPONSE: &str = "file.move.response";
    pub const FILE_DELETE_REQUEST: &str = "file.delete.request";
    pub const FILE_DELETE_RESPONSE: &str = "file.delete.response";
    pub const FILE_HASH_REQUEST: &str = "file.hash.request";
    pub const FILE_HASH_RESPONSE: &str = "file.hash.response";
    pub const TRANSFER_DOWNLOAD_START: &str = "transfer.download.start";
    pub const TRANSFER_DOWNLOAD_ACCEPT: &str = "transfer.download.accept";
    pub const TRANSFER_DOWNLOAD_ZIP_START: &str = "transfer.download.zip.start";
    pub const TRANSFER_DOWNLOAD_ZIP_ACCEPT: &str = "transfer.download.zip.accept";
    pub const TRANSFER_DOWNLOAD_CHUNK: &str = "transfer.download.chunk";
    pub const TRANSFER_DOWNLOAD_END: &str = "transfer.download.end";
    pub const TRANSFER_UPLOAD_START: &str = "transfer.upload.start";
    pub const TRANSFER_UPLOAD_ACCEPT: &str = "transfer.upload.accept";
    pub const TRANSFER_UPLOAD_CHUNK: &str = "transfer.upload.chunk";
    pub const TRANSFER_UPLOAD_END: &str = "transfer.upload.end";
    pub const TRANSFER_CANCEL: &str = "transfer.cancel";
    pub const TRANSFER_PROGRESS: &str = "transfer.progress";
    pub const FILE_ZIP_REQUEST: &str = "file.zip.request";
    pub const FILE_ZIP_RESPONSE: &str = "file.zip.response";
    pub const FILE_UNZIP_REQUEST: &str = "file.unzip.request";
    pub const FILE_UNZIP_RESPONSE: &str = "file.unzip.response";
    pub const TASK_STATUS: &str = "task.status";
    pub const TASK_STATUS_CHANGED: &str = "task.status.changed";
    pub const TASK_ERROR: &str = "task.error";
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Envelope {
    pub version: String,
    pub message_id: Uuid,
    pub request_id: Option<Uuid>,
    pub source: Endpoint,
    pub target: Endpoint,
    pub kind: String,
    pub payload: Value,
}

impl Envelope {
    pub fn new<T: Serialize>(
        source: Endpoint,
        target: Endpoint,
        kind: impl Into<String>,
        payload: &T,
    ) -> Self {
        Self {
            version: "v1".to_string(),
            message_id: Uuid::new_v4(),
            request_id: None,
            source,
            target,
            kind: kind.into(),
            payload: serde_json::to_value(payload).expect("serialize envelope payload"),
        }
    }

    pub fn request<T: Serialize>(
        source: Endpoint,
        target: Endpoint,
        request_id: Uuid,
        kind: impl Into<String>,
        payload: &T,
    ) -> Self {
        let mut envelope = Self::new(source, target, kind, payload);
        envelope.request_id = Some(request_id);
        envelope
    }

    pub fn decode<T: for<'de> Deserialize<'de>>(&self) -> serde_json::Result<T> {
        serde_json::from_value(self.payload.clone())
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct TransferChunk {
    pub transfer_id: String,
    pub seq: u64,
    pub eof: bool,
    pub data: String,
}
