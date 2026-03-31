use std::{collections::HashMap, path::PathBuf};

use base64::{engine::general_purpose::STANDARD, Engine as _};
use futures::{SinkExt, StreamExt};
use onekey_files_common::{
    kinds, AgentRegisterPayload, ApiError, DeleteRequest, DownloadStartRequest, Endpoint,
    Envelope, ErrorCode, FileListRequest, FileOperationResponse, FileStatRequest,
    HeartbeatPayload, MkdirRequest, MoveRequest, RenameRequest, Result, TaskErrorPayload,
    TaskStatusPayload, TaskStatusValue, TransferChunk, TransferProgressPayload, UnzipRequest,
    UploadEndRequest, UploadStartRequest, ZipRequest,
};
use time::OffsetDateTime;
use tokio::{
    fs::{self, File},
    io::{AsyncReadExt, AsyncWriteExt},
    sync::{mpsc, watch, Mutex},
};
use tokio_tungstenite::{connect_async, tungstenite::Message};
use tracing::{error, info, warn};

use crate::{
    archive,
    config::AgentConfig,
    fs_ops,
    path_guard::ensure_allowed_path,
};

const CAPABILITIES: &[&str] = &[
    "list_dir",
    "stat",
    "mkdir",
    "rename",
    "move",
    "delete",
    "upload",
    "download",
    "zip",
    "unzip",
];

struct UploadSession {
    task_id: String,
    final_path: PathBuf,
    temp_path: PathBuf,
    file: File,
    bytes_done: u64,
}

#[derive(Clone)]
pub struct AgentRuntime {
    config: AgentConfig,
}

impl AgentRuntime {
    pub fn new(config: AgentConfig) -> Self {
        Self { config }
    }

    pub async fn run_until_shutdown(
        self,
        mut shutdown: watch::Receiver<bool>,
    ) -> Result<()> {
        loop {
            tokio::select! {
                _ = shutdown.changed() => {
                    return Ok(());
                }
                result = self.run_connection() => {
                    if let Err(error) = result {
                        warn!(agent_id = self.config.agent_id, error = %error, "agent connection ended");
                    }
                }
            }
            tokio::time::sleep(self.config.reconnect_backoff).await;
        }
    }

    async fn run_connection(&self) -> Result<()> {
        let (stream, _) = connect_async(self.config.server_url.as_str())
            .await
            .map_err(|error| ApiError::new(ErrorCode::InternalError, error.to_string()))?;
        let (mut writer, mut reader) = stream.split();
        let (outbound_tx, mut outbound_rx) = mpsc::unbounded_channel::<Envelope>();
        let uploads = std::sync::Arc::new(Mutex::new(HashMap::<String, UploadSession>::new()));

        let writer_task = tokio::spawn(async move {
            while let Some(envelope) = outbound_rx.recv().await {
                match serde_json::to_string(&envelope) {
                    Ok(text) => {
                        if writer.send(Message::Text(text.into())).await.is_err() {
                            break;
                        }
                    }
                    Err(_) => break,
                }
            }
        });

        self.send_register(&outbound_tx)?;
        let mut heartbeat = tokio::time::interval(self.config.heartbeat_interval);

        loop {
            tokio::select! {
                _ = heartbeat.tick() => {
                    self.send_heartbeat(&outbound_tx)?;
                }
                next = reader.next() => {
                    match next {
                        Some(Ok(Message::Text(text))) => {
                            let envelope = serde_json::from_str::<Envelope>(&text)
                                .map_err(|error| ApiError::new(ErrorCode::InvalidRequest, error.to_string()))?;
                            self.handle_server_envelope(envelope, outbound_tx.clone(), uploads.clone()).await?;
                        }
                        Some(Ok(Message::Close(_))) => break,
                        Some(Ok(_)) => {}
                        Some(Err(error)) => {
                            return Err(ApiError::new(ErrorCode::InternalError, error.to_string()));
                        }
                        None => break,
                    }
                }
            }
        }

        writer_task.abort();
        Ok(())
    }

    fn send_register(&self, outbound: &mpsc::UnboundedSender<Envelope>) -> Result<()> {
        let payload = AgentRegisterPayload {
            agent_id: self.config.agent_id.clone(),
            display_name: self.config.display_name.clone(),
            hostname: self.config.hostname.clone(),
            os: self.config.os.clone(),
            arch: self.config.arch.clone(),
            version: self.config.version.clone(),
            capabilities: CAPABILITIES.iter().map(|item| item.to_string()).collect(),
            root_dirs: self.config.root_dir_strings(),
        };
        outbound
            .send(Envelope::new(
                Endpoint::Agent,
                Endpoint::Server,
                kinds::AGENT_REGISTER,
                &payload,
            ))
            .map_err(|_| ApiError::new(ErrorCode::InternalError, "failed to send register"))?;
        info!(agent_id = self.config.agent_id, "agent register sent");
        Ok(())
    }

    fn send_heartbeat(&self, outbound: &mpsc::UnboundedSender<Envelope>) -> Result<()> {
        let payload = HeartbeatPayload {
            agent_id: self.config.agent_id.clone(),
            sent_at: OffsetDateTime::now_utc(),
        };
        outbound
            .send(Envelope::new(
                Endpoint::Agent,
                Endpoint::Server,
                kinds::AGENT_HEARTBEAT,
                &payload,
            ))
            .map_err(|_| ApiError::new(ErrorCode::InternalError, "failed to send heartbeat"))?;
        Ok(())
    }

    async fn handle_server_envelope(
        &self,
        envelope: Envelope,
        outbound: mpsc::UnboundedSender<Envelope>,
        uploads: std::sync::Arc<Mutex<HashMap<String, UploadSession>>>,
    ) -> Result<()> {
        match envelope.kind.as_str() {
            kinds::SERVER_REGISTER_ACK | kinds::SERVER_HEARTBEAT_ACK => Ok(()),
            kinds::FILE_LIST_REQUEST => {
                let request: FileListRequest = envelope.decode().map_err(decode_error)?;
                let response = fs_ops::list_dir(&self.config.root_dirs, request).await;
                self.respond(envelope, response, kinds::FILE_LIST_RESPONSE, outbound)
            }
            kinds::FILE_STAT_REQUEST => {
                let request: FileStatRequest = envelope.decode().map_err(decode_error)?;
                let response = fs_ops::stat_path(&self.config.root_dirs, request).await;
                self.respond(envelope, response, kinds::FILE_STAT_RESPONSE, outbound)
            }
            kinds::FILE_MKDIR_REQUEST => {
                let request: MkdirRequest = envelope.decode().map_err(decode_error)?;
                let response = fs_ops::mkdir(&self.config.root_dirs, request).await;
                self.respond(envelope, response, kinds::FILE_MKDIR_RESPONSE, outbound)
            }
            kinds::FILE_RENAME_REQUEST => {
                let request: RenameRequest = envelope.decode().map_err(decode_error)?;
                let response = fs_ops::rename(&self.config.root_dirs, request).await;
                self.respond(envelope, response, kinds::FILE_RENAME_RESPONSE, outbound)
            }
            kinds::FILE_MOVE_REQUEST => {
                let request: MoveRequest = envelope.decode().map_err(decode_error)?;
                let response = fs_ops::move_path(&self.config.root_dirs, request).await;
                self.respond(envelope, response, kinds::FILE_MOVE_RESPONSE, outbound)
            }
            kinds::FILE_DELETE_REQUEST => {
                let request: DeleteRequest = envelope.decode().map_err(decode_error)?;
                let response = fs_ops::delete_path(&self.config.root_dirs, request).await;
                self.respond(envelope, response, kinds::FILE_DELETE_RESPONSE, outbound)
            }
            kinds::TRANSFER_DOWNLOAD_START => {
                let request: DownloadStartRequest = envelope.decode().map_err(decode_error)?;
                self.handle_download(envelope, request, outbound).await
            }
            kinds::TRANSFER_UPLOAD_START => {
                let request: UploadStartRequest = envelope.decode().map_err(decode_error)?;
                self.handle_upload_start(envelope, request, outbound, uploads).await
            }
            kinds::TRANSFER_UPLOAD_CHUNK => {
                let request: TransferChunk = envelope.decode().map_err(decode_error)?;
                self.handle_upload_chunk(request, outbound, uploads).await
            }
            kinds::TRANSFER_UPLOAD_END => {
                let request: UploadEndRequest = envelope.decode().map_err(decode_error)?;
                self.handle_upload_end(request, outbound, uploads).await
            }
            kinds::FILE_ZIP_REQUEST => {
                let request: ZipRequest = envelope.decode().map_err(decode_error)?;
                self.handle_zip(envelope, request, outbound)
            }
            kinds::FILE_UNZIP_REQUEST => {
                let request: UnzipRequest = envelope.decode().map_err(decode_error)?;
                self.handle_unzip(envelope, request, outbound)
            }
            kinds::TRANSFER_CANCEL => Ok(()),
            _ => Ok(()),
        }
    }

    fn respond<T: serde::Serialize>(
        &self,
        request: Envelope,
        result: Result<T>,
        response_kind: &str,
        outbound: mpsc::UnboundedSender<Envelope>,
    ) -> Result<()> {
        match result {
            Ok(payload) => outbound
                .send(Envelope::request(
                    Endpoint::Agent,
                    Endpoint::Server,
                    request.request_id.ok_or_else(|| {
                        ApiError::new(ErrorCode::InvalidRequest, "request id missing")
                    })?,
                    response_kind,
                    &payload,
                ))
                .map_err(|_| ApiError::new(ErrorCode::InternalError, "failed to send response")),
            Err(error) => self.send_request_error(request.request_id, None, error, outbound),
        }
    }

    async fn handle_download(
        &self,
        request_env: Envelope,
        request: DownloadStartRequest,
        outbound: mpsc::UnboundedSender<Envelope>,
    ) -> Result<()> {
        let path = ensure_allowed_path(&request.path, &self.config.root_dirs)?;
        let metadata = fs::metadata(&path)
            .await
            .map_err(|error| ApiError::new(ErrorCode::FileNotFound, error.to_string()))?;
        if !metadata.is_file() {
            return self.send_request_error(
                request_env.request_id,
                Some(request.task_id),
                ApiError::new(ErrorCode::NotAFile, "download target is not a file"),
                outbound,
            );
        }

        let ack = onekey_files_common::DownloadAcceptResponse {
            task_id: request.task_id.clone(),
            transfer_id: request.transfer_id.clone(),
            file_name: path
                .file_name()
                .map(|name| name.to_string_lossy().to_string())
                .unwrap_or_else(|| "download.bin".to_string()),
            size: metadata.len(),
        };
        outbound
            .send(Envelope::request(
                Endpoint::Agent,
                Endpoint::Server,
                request_env.request_id.ok_or_else(|| {
                    ApiError::new(ErrorCode::InvalidRequest, "request id missing")
                })?,
                kinds::TRANSFER_DOWNLOAD_ACCEPT,
                &ack,
            ))
            .map_err(|_| ApiError::new(ErrorCode::InternalError, "failed to send download ack"))?;

        let transfer_id = request.transfer_id.clone();
        tokio::spawn(async move {
            let mut file = match File::open(&path).await {
                Ok(file) => file,
                Err(error) => {
                    error!(error = %error, "failed to open download file");
                    return;
                }
            };
            let mut seq = 0_u64;
            let mut buffer = vec![0_u8; 16 * 1024];
            loop {
                match file.read(&mut buffer).await {
                    Ok(0) => break,
                    Ok(size) => {
                        let chunk = TransferChunk {
                            transfer_id: transfer_id.clone(),
                            seq,
                            eof: false,
                            data: STANDARD.encode(&buffer[..size]),
                        };
                        if outbound
                            .send(Envelope::new(
                                Endpoint::Agent,
                                Endpoint::Server,
                                kinds::TRANSFER_DOWNLOAD_CHUNK,
                                &chunk,
                            ))
                            .is_err()
                        {
                            return;
                        }
                        seq += 1;
                    }
                    Err(error) => {
                        error!(error = %error, "failed while reading download file");
                        return;
                    }
                }
            }

            let end = serde_json::json!({"transfer_id": transfer_id});
            let _ = outbound.send(Envelope::new(
                Endpoint::Agent,
                Endpoint::Server,
                kinds::TRANSFER_DOWNLOAD_END,
                &end,
            ));
        });

        Ok(())
    }

    async fn handle_upload_start(
        &self,
        request_env: Envelope,
        request: UploadStartRequest,
        outbound: mpsc::UnboundedSender<Envelope>,
        uploads: std::sync::Arc<Mutex<HashMap<String, UploadSession>>>,
    ) -> Result<()> {
        let final_path = ensure_allowed_path(&request.path, &self.config.root_dirs)?;
        if final_path.exists() && !request.overwrite {
            return self.send_request_error(
                request_env.request_id,
                Some(request.task_id),
                ApiError::new(ErrorCode::AlreadyExists, "upload target already exists"),
                outbound,
            );
        }

        if let Some(parent) = final_path.parent() {
            fs::create_dir_all(parent)
                .await
                .map_err(|error| ApiError::new(ErrorCode::InternalError, error.to_string()))?;
        }
        let temp_path = final_path.with_extension(format!("uploading.{}", request.transfer_id));
        let file = File::create(&temp_path)
            .await
            .map_err(|error| ApiError::new(ErrorCode::PermissionDenied, error.to_string()))?;
        uploads.lock().await.insert(
            request.transfer_id.clone(),
            UploadSession {
                task_id: request.task_id.clone(),
                final_path: final_path.clone(),
                temp_path,
                file,
                bytes_done: 0,
            },
        );

        let response = FileOperationResponse {
            path: Some(final_path.to_string_lossy().to_string()),
            message: "upload accepted".to_string(),
        };
        outbound
            .send(Envelope::request(
                Endpoint::Agent,
                Endpoint::Server,
                request_env.request_id.ok_or_else(|| {
                    ApiError::new(ErrorCode::InvalidRequest, "request id missing")
                })?,
                kinds::TRANSFER_UPLOAD_ACCEPT,
                &response,
            ))
            .map_err(|_| ApiError::new(ErrorCode::InternalError, "failed to send upload ack"))?;

        Ok(())
    }

    async fn handle_upload_chunk(
        &self,
        request: TransferChunk,
        outbound: mpsc::UnboundedSender<Envelope>,
        uploads: std::sync::Arc<Mutex<HashMap<String, UploadSession>>>,
    ) -> Result<()> {
        let data = STANDARD
            .decode(request.data.as_bytes())
            .map_err(|error| ApiError::new(ErrorCode::InvalidRequest, error.to_string()))?;
        let mut guard = uploads.lock().await;
        let session = guard.get_mut(&request.transfer_id).ok_or_else(|| {
            ApiError::new(ErrorCode::InvalidRequest, "upload session not found")
        })?;
        session
            .file
            .write_all(&data)
            .await
            .map_err(|error| ApiError::new(ErrorCode::InternalError, error.to_string()))?;
        session.bytes_done += data.len() as u64;

        let progress = TransferProgressPayload {
            task_id: session.task_id.clone(),
            transfer_id: request.transfer_id,
            bytes_done: session.bytes_done,
            bytes_total: None,
            updated_at: OffsetDateTime::now_utc(),
        };
        outbound
            .send(Envelope::new(
                Endpoint::Agent,
                Endpoint::Server,
                kinds::TRANSFER_PROGRESS,
                &progress,
            ))
            .map_err(|_| ApiError::new(ErrorCode::InternalError, "failed to send upload progress"))?;
        Ok(())
    }

    async fn handle_upload_end(
        &self,
        request: UploadEndRequest,
        outbound: mpsc::UnboundedSender<Envelope>,
        uploads: std::sync::Arc<Mutex<HashMap<String, UploadSession>>>,
    ) -> Result<()> {
        let session = uploads
            .lock()
            .await
            .remove(&request.transfer_id)
            .ok_or_else(|| ApiError::new(ErrorCode::InvalidRequest, "upload session missing"))?;
        let mut file = session.file;
        file.flush()
            .await
            .map_err(|error| ApiError::new(ErrorCode::InternalError, error.to_string()))?;
        drop(file);
        fs::rename(&session.temp_path, &session.final_path)
            .await
            .map_err(|error| ApiError::new(ErrorCode::InternalError, error.to_string()))?;
        self.send_task_status(
            &outbound,
            TaskStatusPayload {
                task_id: request.task_id,
                kind: kinds::TRANSFER_UPLOAD_START.to_string(),
                status: TaskStatusValue::Completed,
                path: Some(session.final_path.to_string_lossy().to_string()),
                message: Some("upload completed".to_string()),
                error: None,
                updated_at: OffsetDateTime::now_utc(),
            },
        )
    }

    fn handle_zip(
        &self,
        request_env: Envelope,
        request: ZipRequest,
        outbound: mpsc::UnboundedSender<Envelope>,
    ) -> Result<()> {
        let response = FileOperationResponse {
            path: Some(request.target_path.clone()),
            message: "zip task accepted".to_string(),
        };
        outbound
            .send(Envelope::request(
                Endpoint::Agent,
                Endpoint::Server,
                request_env.request_id.ok_or_else(|| {
                    ApiError::new(ErrorCode::InvalidRequest, "request id missing")
                })?,
                kinds::FILE_ZIP_RESPONSE,
                &response,
            ))
            .map_err(|_| ApiError::new(ErrorCode::InternalError, "failed to send zip ack"))?;

        let roots = self.config.root_dirs.clone();
        let task_id = request.task_id.clone();
        let target_path = request.target_path.clone();
        let target_path_for_job = target_path.clone();
        let source_paths = request.source_paths.clone();
        let error_task_id = task_id.clone();
        let overwrite = request.overwrite;
        tokio::spawn(async move {
            let _ = send_task_status_direct(
                &outbound,
                TaskStatusPayload {
                    task_id: task_id.clone(),
                    kind: kinds::FILE_ZIP_REQUEST.to_string(),
                    status: TaskStatusValue::Running,
                    path: Some(target_path.clone()),
                    message: Some("zip running".to_string()),
                    error: None,
                    updated_at: OffsetDateTime::now_utc(),
                },
            );
            let result = tokio::task::spawn_blocking(move || {
                archive::zip_paths(&roots, &source_paths, &target_path_for_job, overwrite)
            })
            .await
            .map_err(|error| ApiError::new(ErrorCode::InternalError, error.to_string()))
            .and_then(|value| value);

            match result {
                Ok(_) => {
                    let _ = send_task_status_direct(
                        &outbound,
                        TaskStatusPayload {
                            task_id,
                            kind: kinds::FILE_ZIP_REQUEST.to_string(),
                            status: TaskStatusValue::Completed,
                            path: Some(target_path),
                            message: Some("zip completed".to_string()),
                            error: None,
                            updated_at: OffsetDateTime::now_utc(),
                        },
                    );
                }
                Err(error) => {
                    let _ = send_task_error_direct(&outbound, Some(error_task_id), error);
                }
            }
        });
        Ok(())
    }

    fn handle_unzip(
        &self,
        request_env: Envelope,
        request: UnzipRequest,
        outbound: mpsc::UnboundedSender<Envelope>,
    ) -> Result<()> {
        let response = FileOperationResponse {
            path: Some(request.target_dir.clone()),
            message: "unzip task accepted".to_string(),
        };
        outbound
            .send(Envelope::request(
                Endpoint::Agent,
                Endpoint::Server,
                request_env.request_id.ok_or_else(|| {
                    ApiError::new(ErrorCode::InvalidRequest, "request id missing")
                })?,
                kinds::FILE_UNZIP_RESPONSE,
                &response,
            ))
            .map_err(|_| ApiError::new(ErrorCode::InternalError, "failed to send unzip ack"))?;

        let roots = self.config.root_dirs.clone();
        let task_id = request.task_id.clone();
        let archive_path = request.archive_path.clone();
        let target_dir = request.target_dir.clone();
        let target_dir_for_job = target_dir.clone();
        let error_task_id = task_id.clone();
        let overwrite = request.overwrite;
        tokio::spawn(async move {
            let _ = send_task_status_direct(
                &outbound,
                TaskStatusPayload {
                    task_id: task_id.clone(),
                    kind: kinds::FILE_UNZIP_REQUEST.to_string(),
                    status: TaskStatusValue::Running,
                    path: Some(target_dir.clone()),
                    message: Some("unzip running".to_string()),
                    error: None,
                    updated_at: OffsetDateTime::now_utc(),
                },
            );
            let result = tokio::task::spawn_blocking(move || {
                archive::unzip_archive(&roots, &archive_path, &target_dir_for_job, overwrite)
            })
            .await
            .map_err(|error| ApiError::new(ErrorCode::InternalError, error.to_string()))
            .and_then(|value| value);

            match result {
                Ok(_) => {
                    let _ = send_task_status_direct(
                        &outbound,
                        TaskStatusPayload {
                            task_id,
                            kind: kinds::FILE_UNZIP_REQUEST.to_string(),
                            status: TaskStatusValue::Completed,
                            path: Some(target_dir),
                            message: Some("unzip completed".to_string()),
                            error: None,
                            updated_at: OffsetDateTime::now_utc(),
                        },
                    );
                }
                Err(error) => {
                    let _ = send_task_error_direct(&outbound, Some(error_task_id), error);
                }
            }
        });
        Ok(())
    }

    fn send_request_error(
        &self,
        request_id: Option<uuid::Uuid>,
        task_id: Option<String>,
        error: ApiError,
        outbound: mpsc::UnboundedSender<Envelope>,
    ) -> Result<()> {
        outbound
            .send(Envelope {
                version: "v1".to_string(),
                message_id: uuid::Uuid::new_v4(),
                request_id,
                source: Endpoint::Agent,
                target: Endpoint::Server,
                kind: kinds::TASK_ERROR.to_string(),
                payload: serde_json::to_value(TaskErrorPayload { task_id, error })
                    .expect("serialize task error"),
            })
            .map_err(|_| ApiError::new(ErrorCode::InternalError, "failed to send task error"))
    }

    fn send_task_status(
        &self,
        outbound: &mpsc::UnboundedSender<Envelope>,
        payload: TaskStatusPayload,
    ) -> Result<()> {
        send_task_status_direct(outbound, payload)
    }
}

fn decode_error(error: serde_json::Error) -> ApiError {
    ApiError::new(ErrorCode::InvalidRequest, error.to_string())
}

fn send_task_status_direct(
    outbound: &mpsc::UnboundedSender<Envelope>,
    payload: TaskStatusPayload,
) -> Result<()> {
    outbound
        .send(Envelope::new(
            Endpoint::Agent,
            Endpoint::Server,
            kinds::TASK_STATUS,
            &payload,
        ))
        .map_err(|_| ApiError::new(ErrorCode::InternalError, "failed to send task status"))
}

fn send_task_error_direct(
    outbound: &mpsc::UnboundedSender<Envelope>,
    task_id: Option<String>,
    error: ApiError,
) -> Result<()> {
    outbound
        .send(Envelope::new(
            Endpoint::Agent,
            Endpoint::Server,
            kinds::TASK_ERROR,
            &TaskErrorPayload { task_id, error },
        ))
        .map_err(|_| ApiError::new(ErrorCode::InternalError, "failed to send task error"))
}
