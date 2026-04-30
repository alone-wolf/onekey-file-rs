use std::{collections::HashMap, path::PathBuf, time::Instant};

use base64::{Engine as _, engine::general_purpose::STANDARD};
use futures::{SinkExt, StreamExt};
use onekey_files_common::{
    AgentAuthPayload, AgentRegisterPayload, ApiError, DeleteRequest, DownloadAcceptResponse,
    DownloadStartRequest, Endpoint, Envelope, ErrorCode, FileListRequest, FileOperationResponse,
    FileSearchRequest, FileStatRequest, HashRequest, HeartbeatPayload, MkdirRequest, MoveRequest,
    RenameRequest, Result, StreamingZipDownloadAcceptResponse, StreamingZipDownloadStartRequest,
    TaskErrorPayload, TaskStatusPayload, TaskStatusValue, TransferChunk, TransferProgressPayload,
    UnzipRequest, UploadEndRequest, UploadStartRequest, ZipRequest, kinds,
};
use time::OffsetDateTime;
use tokio::{
    fs::{self, File},
    io::{AsyncReadExt, AsyncWriteExt},
    sync::{Mutex, mpsc, watch},
};
use tokio_tungstenite::{connect_async, tungstenite::Message};
use tracing::{debug, error, info, warn};

use crate::{archive, config::AgentConfig, fs_ops, path_guard::ensure_allowed_path};

const CAPABILITIES: &[&str] = &[
    "list_dir",
    "stat",
    "mkdir",
    "rename",
    "move",
    "delete",
    "hash",
    "upload",
    "download",
    "zip",
    "unzip",
    "download_zip",
];

struct UploadSession {
    task_id: String,
    final_path: PathBuf,
    temp_path: PathBuf,
    file: File,
    bytes_done: u64,
    started_at: Instant,
    next_progress_log_bytes: u64,
}

struct DownloadChunkWriter {
    outbound: mpsc::UnboundedSender<Envelope>,
    transfer_id: String,
    chunk_size: usize,
    next_seq: u64,
    buffer: Vec<u8>,
}

impl DownloadChunkWriter {
    fn new(
        outbound: mpsc::UnboundedSender<Envelope>,
        transfer_id: String,
        chunk_size: usize,
    ) -> Self {
        Self {
            outbound,
            transfer_id,
            chunk_size,
            next_seq: 0,
            buffer: Vec::with_capacity(chunk_size.max(1)),
        }
    }

    fn flush_buffer(&mut self, force: bool) -> std::io::Result<()> {
        while self.buffer.len() >= self.chunk_size || (force && !self.buffer.is_empty()) {
            let chunk_len = if self.buffer.len() >= self.chunk_size && !force {
                self.chunk_size
            } else {
                self.buffer.len()
            };
            let data = self.buffer.drain(..chunk_len).collect::<Vec<_>>();
            let envelope = Envelope::new(
                Endpoint::Agent,
                Endpoint::Server,
                kinds::TRANSFER_DOWNLOAD_CHUNK,
                &TransferChunk {
                    transfer_id: self.transfer_id.clone(),
                    seq: self.next_seq,
                    eof: false,
                    data: STANDARD.encode(&data),
                },
            );
            self.outbound.send(envelope).map_err(|_| {
                std::io::Error::new(
                    std::io::ErrorKind::BrokenPipe,
                    "failed to send download chunk",
                )
            })?;
            self.next_seq += 1;
        }
        Ok(())
    }
}

impl std::io::Write for DownloadChunkWriter {
    fn write(&mut self, buf: &[u8]) -> std::io::Result<usize> {
        self.buffer.extend_from_slice(buf);
        self.flush_buffer(false)?;
        Ok(buf.len())
    }

    fn flush(&mut self) -> std::io::Result<()> {
        self.flush_buffer(true)
    }
}

#[derive(Clone)]
pub struct AgentRuntime {
    config: AgentConfig,
}

impl AgentRuntime {
    pub fn new(config: AgentConfig) -> Self {
        Self { config }
    }

    pub async fn run_until_shutdown(self, mut shutdown: watch::Receiver<bool>) -> Result<()> {
        info!(
            component = "agent",
            event = "agent.startup",
            outcome = "configured",
            agent_id = %self.config.agent_id,
            server_url = %self.config.server_url,
            root_dirs_count = self.config.root_dirs.len(),
            heartbeat_secs = self.config.heartbeat_interval.as_secs(),
            reconnect_secs = self.config.reconnect_backoff.as_secs(),
            "agent runtime configured"
        );
        loop {
            tokio::select! {
                _ = shutdown.changed() => {
                    return Ok(());
                }
                result = self.run_connection() => {
                    if let Err(error) = result {
                        warn!(
                            component = "agent",
                            event = "agent.connection",
                            outcome = "failed",
                            agent_id = %self.config.agent_id,
                            error_code = ?error.code,
                            error = %error,
                            "agent connection ended"
                        );
                    }
                }
            }
            info!(
                component = "agent",
                event = "agent.reconnect",
                outcome = "scheduled",
                agent_id = %self.config.agent_id,
                delay_secs = self.config.reconnect_backoff.as_secs(),
                "scheduling reconnect"
            );
            tokio::time::sleep(self.config.reconnect_backoff).await;
        }
    }

    async fn run_connection(&self) -> Result<()> {
        info!(
            component = "agent",
            event = "agent.connect",
            outcome = "started",
            agent_id = %self.config.agent_id,
            server_url = %self.config.server_url,
            "connecting to server"
        );
        let (stream, _) = connect_async(self.config.server_url.as_str())
            .await
            .map_err(|error| ApiError::new(ErrorCode::InternalError, error.to_string()))?;
        info!(
            component = "agent",
            event = "agent.connect",
            outcome = "connected",
            agent_id = %self.config.agent_id,
            server_url = %self.config.server_url,
            "agent websocket connected"
        );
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
                        Some(Ok(Message::Close(_))) => {
                            info!(
                                component = "agent",
                                event = "agent.connection",
                                outcome = "disconnected",
                                agent_id = %self.config.agent_id,
                                "server closed websocket"
                            );
                            break
                        },
                        Some(Ok(_)) => {}
                        Some(Err(error)) => {
                            return Err(ApiError::new(ErrorCode::InternalError, error.to_string()));
                        }
                        None => {
                            info!(
                                component = "agent",
                                event = "agent.connection",
                                outcome = "disconnected",
                                agent_id = %self.config.agent_id,
                                "agent websocket stream ended"
                            );
                            break
                        },
                    }
                }
            }
        }

        writer_task.abort();
        Ok(())
    }

    fn send_register(&self, outbound: &mpsc::UnboundedSender<Envelope>) -> Result<()> {
        info!(
            component = "agent",
            event = "agent.register",
            outcome = "started",
            agent_id = %self.config.agent_id,
            token_present = self.config.agent_token.is_some(),
            "sending agent register"
        );
        let payload = AgentRegisterPayload {
            agent_id: self.config.agent_id.clone(),
            display_name: self.config.display_name.clone(),
            hostname: self.config.hostname.clone(),
            os: self.config.os.clone(),
            arch: self.config.arch.clone(),
            version: self.config.version.clone(),
            capabilities: CAPABILITIES.iter().map(|item| item.to_string()).collect(),
            root_dirs: self.config.root_dir_strings(),
            auth: self
                .config
                .agent_token
                .as_ref()
                .map(|token| AgentAuthPayload {
                    scheme: "bearer".to_string(),
                    token: token.clone(),
                }),
        };
        outbound
            .send(Envelope::new(
                Endpoint::Agent,
                Endpoint::Server,
                kinds::AGENT_REGISTER,
                &payload,
            ))
            .map_err(|_| ApiError::new(ErrorCode::InternalError, "failed to send register"))?;
        info!(
            component = "agent",
            event = "agent.register",
            outcome = "sent",
            agent_id = %self.config.agent_id,
            "agent register sent"
        );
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
        debug!(
            component = "agent",
            event = "agent.heartbeat",
            outcome = "sent",
            agent_id = %self.config.agent_id,
            "heartbeat sent"
        );
        Ok(())
    }

    async fn handle_server_envelope(
        &self,
        envelope: Envelope,
        outbound: mpsc::UnboundedSender<Envelope>,
        uploads: std::sync::Arc<Mutex<HashMap<String, UploadSession>>>,
    ) -> Result<()> {
        match envelope.kind.as_str() {
            kinds::SERVER_REGISTER_ACK => {
                let accepted = envelope
                    .payload
                    .get("accepted")
                    .and_then(|value| value.as_bool())
                    .unwrap_or_else(|| {
                        envelope
                            .payload
                            .get("ok")
                            .and_then(|value| value.as_bool())
                            .unwrap_or(false)
                    });
                if accepted {
                    info!(
                        component = "agent",
                        event = "agent.register",
                        outcome = "accepted",
                        agent_id = %self.config.agent_id,
                        "agent register accepted"
                    );
                    Ok(())
                } else {
                    let message = envelope
                        .payload
                        .get("error")
                        .and_then(|value| value.get("message"))
                        .and_then(|value| value.as_str())
                        .unwrap_or("agent register rejected");
                    warn!(
                        component = "agent",
                        event = "agent.register",
                        outcome = "rejected",
                        agent_id = %self.config.agent_id,
                        error_code = ?ErrorCode::AgentUnauthorized,
                        error = %message,
                        "agent register rejected"
                    );
                    Err(ApiError::new(ErrorCode::AgentUnauthorized, message))
                }
            }
            kinds::SERVER_HEARTBEAT_ACK => {
                debug!(
                    component = "agent",
                    event = "agent.heartbeat",
                    outcome = "ack",
                    agent_id = %self.config.agent_id,
                    "heartbeat acknowledged"
                );
                Ok(())
            }
            kinds::FILE_LIST_REQUEST => {
                let request: FileListRequest = envelope.decode().map_err(decode_error)?;
                let started_at = Instant::now();
                info!(
                    component = "agent",
                    event = "file.list",
                    outcome = "started",
                    agent_id = %self.config.agent_id,
                    path = %request.path,
                    "listing directory"
                );
                let response = fs_ops::list_dir(&self.config.root_dirs, request).await;
                self.log_result(
                    "file.list",
                    None,
                    None,
                    started_at,
                    response.as_ref().ok().map(|payload| payload.path.as_str()),
                    response.as_ref().err(),
                );
                self.respond(envelope, response, kinds::FILE_LIST_RESPONSE, outbound)
            }
            kinds::FILE_SEARCH_REQUEST => {
                let request: FileSearchRequest = envelope.decode().map_err(decode_error)?;
                let started_at = Instant::now();
                info!(
                    component = "agent",
                    event = "file.search",
                    outcome = "started",
                    agent_id = %self.config.agent_id,
                    path = %request.base_path,
                    recursive = request.recursive,
                    "searching files"
                );
                let response = fs_ops::search_paths(&self.config.root_dirs, request).await;
                self.log_result(
                    "file.search",
                    None,
                    None,
                    started_at,
                    response
                        .as_ref()
                        .ok()
                        .map(|payload| payload.base_path.as_str()),
                    response.as_ref().err(),
                );
                self.respond(envelope, response, kinds::FILE_SEARCH_RESPONSE, outbound)
            }
            kinds::FILE_STAT_REQUEST => {
                let request: FileStatRequest = envelope.decode().map_err(decode_error)?;
                let started_at = Instant::now();
                info!(
                    component = "agent",
                    event = "file.stat",
                    outcome = "started",
                    agent_id = %self.config.agent_id,
                    path = %request.path,
                    "stating path"
                );
                let response = fs_ops::stat_path(&self.config.root_dirs, request).await;
                self.log_result(
                    "file.stat",
                    None,
                    None,
                    started_at,
                    response
                        .as_ref()
                        .ok()
                        .map(|payload| payload.entry.path.as_str()),
                    response.as_ref().err(),
                );
                self.respond(envelope, response, kinds::FILE_STAT_RESPONSE, outbound)
            }
            kinds::FILE_MKDIR_REQUEST => {
                let request: MkdirRequest = envelope.decode().map_err(decode_error)?;
                let started_at = Instant::now();
                info!(
                    component = "agent",
                    event = "file.mkdir",
                    outcome = "started",
                    agent_id = %self.config.agent_id,
                    path = %request.path,
                    "creating directory"
                );
                let response = fs_ops::mkdir(&self.config.root_dirs, request).await;
                self.log_result(
                    "file.mkdir",
                    None,
                    None,
                    started_at,
                    response
                        .as_ref()
                        .ok()
                        .and_then(|payload| payload.path.as_deref()),
                    response.as_ref().err(),
                );
                self.respond(envelope, response, kinds::FILE_MKDIR_RESPONSE, outbound)
            }
            kinds::FILE_RENAME_REQUEST => {
                let request: RenameRequest = envelope.decode().map_err(decode_error)?;
                let started_at = Instant::now();
                let src_path = request.path.clone();
                let new_name = request.new_name.clone();
                info!(
                    component = "agent",
                    event = "file.rename",
                    outcome = "started",
                    agent_id = %self.config.agent_id,
                    path = %src_path,
                    kind = %new_name,
                    "renaming path"
                );
                let response = fs_ops::rename(&self.config.root_dirs, request).await;
                self.log_result(
                    "file.rename",
                    None,
                    None,
                    started_at,
                    response
                        .as_ref()
                        .ok()
                        .and_then(|payload| payload.path.as_deref()),
                    response.as_ref().err(),
                );
                self.respond(envelope, response, kinds::FILE_RENAME_RESPONSE, outbound)
            }
            kinds::FILE_MOVE_REQUEST => {
                let request: MoveRequest = envelope.decode().map_err(decode_error)?;
                let started_at = Instant::now();
                info!(
                    component = "agent",
                    event = "file.move",
                    outcome = "started",
                    agent_id = %self.config.agent_id,
                    path = %request.src_path,
                    kind = %request.dst_path,
                    "moving path"
                );
                let response = fs_ops::move_path(&self.config.root_dirs, request).await;
                self.log_result(
                    "file.move",
                    None,
                    None,
                    started_at,
                    response
                        .as_ref()
                        .ok()
                        .and_then(|payload| payload.path.as_deref()),
                    response.as_ref().err(),
                );
                self.respond(envelope, response, kinds::FILE_MOVE_RESPONSE, outbound)
            }
            kinds::FILE_DELETE_REQUEST => {
                let request: DeleteRequest = envelope.decode().map_err(decode_error)?;
                let started_at = Instant::now();
                info!(
                    component = "agent",
                    event = "file.delete",
                    outcome = "started",
                    agent_id = %self.config.agent_id,
                    path = %request.path,
                    kind = %request.recursive,
                    "deleting path"
                );
                let response = fs_ops::delete_path(&self.config.root_dirs, request).await;
                self.log_result(
                    "file.delete",
                    None,
                    None,
                    started_at,
                    response
                        .as_ref()
                        .ok()
                        .and_then(|payload| payload.path.as_deref()),
                    response.as_ref().err(),
                );
                self.respond(envelope, response, kinds::FILE_DELETE_RESPONSE, outbound)
            }
            kinds::FILE_HASH_REQUEST => {
                let request: HashRequest = envelope.decode().map_err(decode_error)?;
                self.handle_hash(envelope, request, outbound)
            }
            kinds::TRANSFER_DOWNLOAD_START => {
                let request: DownloadStartRequest = envelope.decode().map_err(decode_error)?;
                self.handle_download(envelope, request, outbound).await
            }
            kinds::TRANSFER_DOWNLOAD_ZIP_START => {
                let request: StreamingZipDownloadStartRequest =
                    envelope.decode().map_err(decode_error)?;
                self.handle_download_zip(envelope, request, outbound)
            }
            kinds::TRANSFER_UPLOAD_START => {
                let request: UploadStartRequest = envelope.decode().map_err(decode_error)?;
                self.handle_upload_start(envelope, request, outbound, uploads)
                    .await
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
        info!(
            component = "agent",
            event = "download",
            outcome = "started",
            agent_id = %self.config.agent_id,
            task_id = %request.task_id,
            transfer_id = %request.transfer_id,
            path = %request.path,
            "download requested"
        );
        let path = ensure_allowed_path(&request.path, &self.config.root_dirs)?;
        let metadata = fs::metadata(&path)
            .await
            .map_err(|error| ApiError::new(ErrorCode::FileNotFound, error.to_string()))?;
        if !metadata.is_file() {
            warn!(
                component = "agent",
                event = "download",
                outcome = "failed",
                agent_id = %self.config.agent_id,
                task_id = %request.task_id,
                transfer_id = %request.transfer_id,
                path = %request.path,
                error_code = ?ErrorCode::NotAFile,
                "download target is not a file"
            );
            return self.send_request_error(
                request_env.request_id,
                Some(request.task_id),
                ApiError::new(ErrorCode::NotAFile, "download target is not a file"),
                outbound,
            );
        }

        let file_size = metadata.len();
        let ack = DownloadAcceptResponse {
            task_id: request.task_id.clone(),
            transfer_id: request.transfer_id.clone(),
            file_name: path
                .file_name()
                .map(|name| name.to_string_lossy().to_string())
                .unwrap_or_else(|| "download.bin".to_string()),
            size: file_size,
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
        let task_id = request.task_id.clone();
        let path_text = path.to_string_lossy().to_string();
        let agent_id = self.config.agent_id.clone();
        tokio::spawn(async move {
            let started_at = Instant::now();
            let mut file = match File::open(&path).await {
                Ok(file) => file,
                Err(error) => {
                    error!(
                        component = "agent",
                        event = "download",
                        outcome = "failed",
                        agent_id = %agent_id,
                        task_id = %task_id,
                        transfer_id = %transfer_id,
                        path = %path_text,
                        error = %error,
                        "failed to open download file"
                    );
                    return;
                }
            };
            let mut seq = 0_u64;
            let mut buffer = vec![0_u8; 16 * 1024];
            let mut bytes_done = 0_u64;
            let mut next_progress_pct = 10_u64;
            loop {
                match file.read(&mut buffer).await {
                    Ok(0) => break,
                    Ok(size) => {
                        bytes_done += size as u64;
                        if file_size > 0 {
                            let progress_pct =
                                (bytes_done.saturating_mul(100) / file_size).min(100);
                            if progress_pct >= next_progress_pct {
                                info!(
                                    component = "agent",
                                    event = "download",
                                    outcome = "progress",
                                    agent_id = %agent_id,
                                    task_id = %task_id,
                                    transfer_id = %transfer_id,
                                    path = %path_text,
                                    bytes_done,
                                    bytes_total = file_size,
                                    progress_pct,
                                    "download progress"
                                );
                                while next_progress_pct <= progress_pct {
                                    next_progress_pct += 10;
                                }
                            }
                        }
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
                        error!(
                            component = "agent",
                            event = "download",
                            outcome = "failed",
                            agent_id = %agent_id,
                            task_id = %task_id,
                            transfer_id = %transfer_id,
                            path = %path_text,
                            error = %error,
                            "failed while reading download file"
                        );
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
            info!(
                component = "agent",
                event = "download",
                outcome = "completed",
                agent_id = %agent_id,
                task_id = %task_id,
                transfer_id = %request.transfer_id,
                path = %path_text,
                bytes = bytes_done,
                duration_ms = started_at.elapsed().as_millis() as u64,
                "download completed"
            );
        });

        Ok(())
    }

    fn handle_download_zip(
        &self,
        request_env: Envelope,
        request: StreamingZipDownloadStartRequest,
        outbound: mpsc::UnboundedSender<Envelope>,
    ) -> Result<()> {
        info!(
            component = "agent",
            event = "download_zip",
            outcome = "started",
            agent_id = %self.config.agent_id,
            task_id = %request.task_id,
            transfer_id = %request.transfer_id,
            path = %request.download_name,
            sources = request.source_paths.len(),
            "streaming zip download requested"
        );
        archive::validate_zip_sources(&self.config.root_dirs, &request.source_paths)?;

        let ack = StreamingZipDownloadAcceptResponse {
            task_id: request.task_id.clone(),
            transfer_id: request.transfer_id.clone(),
            file_name: request.download_name.clone(),
            size: None,
        };
        outbound
            .send(Envelope::request(
                Endpoint::Agent,
                Endpoint::Server,
                request_env.request_id.ok_or_else(|| {
                    ApiError::new(ErrorCode::InvalidRequest, "request id missing")
                })?,
                kinds::TRANSFER_DOWNLOAD_ZIP_ACCEPT,
                &ack,
            ))
            .map_err(|_| {
                ApiError::new(
                    ErrorCode::InternalError,
                    "failed to send streaming zip download ack",
                )
            })?;

        let roots = self.config.root_dirs.clone();
        let source_paths = request.source_paths.clone();
        let task_id = request.task_id.clone();
        let transfer_id = request.transfer_id.clone();
        let download_name = request.download_name.clone();
        let agent_id = self.config.agent_id.clone();
        tokio::spawn(async move {
            let started_at = Instant::now();
            let transfer_id_for_job = transfer_id.clone();
            let outbound_for_job = outbound.clone();
            let result = tokio::task::spawn_blocking(move || {
                let writer =
                    DownloadChunkWriter::new(outbound_for_job, transfer_id_for_job, 16 * 1024);
                archive::write_zip_stream(writer, &roots, &source_paths)
            })
            .await
            .map_err(|error| ApiError::new(ErrorCode::InternalError, error.to_string()))
            .and_then(|value| value);

            match result {
                Ok(_) => {
                    info!(
                        component = "agent",
                        event = "download_zip",
                        outcome = "completed",
                        agent_id = %agent_id,
                        task_id = %task_id,
                        transfer_id = %ack.transfer_id,
                        path = %download_name,
                        duration_ms = started_at.elapsed().as_millis() as u64,
                        "streaming zip download completed"
                    );
                }
                Err(error) => {
                    warn!(
                        component = "agent",
                        event = "download_zip",
                        outcome = "failed",
                        agent_id = %agent_id,
                        task_id = %task_id,
                        transfer_id = %ack.transfer_id,
                        path = %download_name,
                        error_code = ?error.code,
                        error = %error,
                        duration_ms = started_at.elapsed().as_millis() as u64,
                        "streaming zip download failed"
                    );
                }
            }
            let end = serde_json::json!({ "transfer_id": transfer_id });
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
        info!(
            component = "agent",
            event = "upload",
            outcome = "started",
            agent_id = %self.config.agent_id,
            task_id = %request.task_id,
            transfer_id = %request.transfer_id,
            path = %request.path,
            "upload started"
        );
        let final_path = ensure_allowed_path(&request.path, &self.config.root_dirs)?;
        if final_path.exists() && !request.overwrite {
            warn!(
                component = "agent",
                event = "upload",
                outcome = "failed",
                agent_id = %self.config.agent_id,
                task_id = %request.task_id,
                transfer_id = %request.transfer_id,
                path = %request.path,
                error_code = ?ErrorCode::AlreadyExists,
                "upload target already exists"
            );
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
                started_at: Instant::now(),
                next_progress_log_bytes: 1024 * 1024,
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
        let session = guard
            .get_mut(&request.transfer_id)
            .ok_or_else(|| ApiError::new(ErrorCode::InvalidRequest, "upload session not found"))?;
        session
            .file
            .write_all(&data)
            .await
            .map_err(|error| ApiError::new(ErrorCode::InternalError, error.to_string()))?;
        session.bytes_done += data.len() as u64;
        if session.bytes_done >= session.next_progress_log_bytes {
            info!(
                component = "agent",
                event = "upload",
                outcome = "progress",
                agent_id = %self.config.agent_id,
                task_id = %session.task_id,
                transfer_id = %request.transfer_id,
                path = %session.final_path.to_string_lossy(),
                bytes_done = session.bytes_done,
                "upload progress"
            );
            session.next_progress_log_bytes += 1024 * 1024;
        }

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
            .map_err(|_| {
                ApiError::new(ErrorCode::InternalError, "failed to send upload progress")
            })?;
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
        info!(
            component = "agent",
            event = "upload",
            outcome = "completed",
            agent_id = %self.config.agent_id,
            task_id = %request.task_id,
            transfer_id = %request.transfer_id,
            path = %session.final_path.to_string_lossy(),
            bytes = session.bytes_done,
            duration_ms = session.started_at.elapsed().as_millis() as u64,
            "upload completed"
        );
        self.send_task_status(
            &outbound,
            TaskStatusPayload {
                task_id: request.task_id,
                kind: kinds::TRANSFER_UPLOAD_START.to_string(),
                status: TaskStatusValue::Completed,
                path: Some(session.final_path.to_string_lossy().to_string()),
                message: Some("upload completed".to_string()),
                error: None,
                result: None,
                updated_at: OffsetDateTime::now_utc(),
            },
        )
    }

    fn handle_hash(
        &self,
        request_env: Envelope,
        request: HashRequest,
        outbound: mpsc::UnboundedSender<Envelope>,
    ) -> Result<()> {
        info!(
            component = "agent",
            event = "file.hash",
            outcome = "started",
            agent_id = %self.config.agent_id,
            task_id = %request.task_id,
            path = %request.path,
            kind = %request.algorithm,
            "hash task started"
        );
        let response = FileOperationResponse {
            path: Some(request.path.clone()),
            message: "hash task accepted".to_string(),
        };
        outbound
            .send(Envelope::request(
                Endpoint::Agent,
                Endpoint::Server,
                request_env.request_id.ok_or_else(|| {
                    ApiError::new(ErrorCode::InvalidRequest, "request id missing")
                })?,
                kinds::FILE_HASH_RESPONSE,
                &response,
            ))
            .map_err(|_| ApiError::new(ErrorCode::InternalError, "failed to send hash ack"))?;

        let roots = self.config.root_dirs.clone();
        let task_id = request.task_id.clone();
        let path = request.path.clone();
        let error_task_id = task_id.clone();
        let algorithm = request.algorithm.clone();
        let agent_id = self.config.agent_id.clone();
        tokio::spawn(async move {
            let started_at = Instant::now();
            let _ = send_task_status_direct(
                &outbound,
                TaskStatusPayload {
                    task_id: task_id.clone(),
                    kind: kinds::FILE_HASH_REQUEST.to_string(),
                    status: TaskStatusValue::Running,
                    path: Some(path.clone()),
                    message: Some("hash running".to_string()),
                    error: None,
                    result: None,
                    updated_at: OffsetDateTime::now_utc(),
                },
            );

            match fs_ops::hash_file_task(&roots, request).await {
                Ok(result) => {
                    info!(
                        component = "agent",
                        event = "file.hash",
                        outcome = "completed",
                        agent_id = %agent_id,
                        task_id = %task_id,
                        path = %result.path,
                        kind = %result.algorithm,
                        bytes = result.size,
                        duration_ms = started_at.elapsed().as_millis() as u64,
                        "hash task completed"
                    );
                    let _ = send_task_status_direct(
                        &outbound,
                        TaskStatusPayload {
                            task_id,
                            kind: kinds::FILE_HASH_REQUEST.to_string(),
                            status: TaskStatusValue::Completed,
                            path: Some(result.path.clone()),
                            message: Some("hash completed".to_string()),
                            error: None,
                            result: Some(
                                serde_json::to_value(&result).expect("serialize hash task result"),
                            ),
                            updated_at: OffsetDateTime::now_utc(),
                        },
                    );
                }
                Err(error) => {
                    warn!(
                        component = "agent",
                        event = "file.hash",
                        outcome = "failed",
                        agent_id = %agent_id,
                        task_id = %error_task_id,
                        path = %path,
                        kind = %algorithm,
                        error_code = ?error.code,
                        error = %error,
                        duration_ms = started_at.elapsed().as_millis() as u64,
                        "hash task failed"
                    );
                    let _ = send_task_error_direct(&outbound, Some(error_task_id), error);
                }
            }
        });

        Ok(())
    }

    fn handle_zip(
        &self,
        request_env: Envelope,
        request: ZipRequest,
        outbound: mpsc::UnboundedSender<Envelope>,
    ) -> Result<()> {
        info!(
            component = "agent",
            event = "file.zip",
            outcome = "started",
            agent_id = %self.config.agent_id,
            task_id = %request.task_id,
            path = %request.target_path,
            kind = %request.source_paths.len(),
            "zip task started"
        );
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
        let agent_id = self.config.agent_id.clone();
        tokio::spawn(async move {
            let started_at = Instant::now();
            let _ = send_task_status_direct(
                &outbound,
                TaskStatusPayload {
                    task_id: task_id.clone(),
                    kind: kinds::FILE_ZIP_REQUEST.to_string(),
                    status: TaskStatusValue::Running,
                    path: Some(target_path.clone()),
                    message: Some("zip running".to_string()),
                    error: None,
                    result: None,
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
                    info!(
                        component = "agent",
                        event = "file.zip",
                        outcome = "completed",
                        agent_id = %agent_id,
                        task_id = %task_id,
                        path = %target_path,
                        duration_ms = started_at.elapsed().as_millis() as u64,
                        "zip task completed"
                    );
                    let _ = send_task_status_direct(
                        &outbound,
                        TaskStatusPayload {
                            task_id,
                            kind: kinds::FILE_ZIP_REQUEST.to_string(),
                            status: TaskStatusValue::Completed,
                            path: Some(target_path),
                            message: Some("zip completed".to_string()),
                            error: None,
                            result: None,
                            updated_at: OffsetDateTime::now_utc(),
                        },
                    );
                }
                Err(error) => {
                    warn!(
                        component = "agent",
                        event = "file.zip",
                        outcome = "failed",
                        agent_id = %agent_id,
                        task_id = %error_task_id,
                        path = %target_path,
                        error_code = ?error.code,
                        error = %error,
                        duration_ms = started_at.elapsed().as_millis() as u64,
                        "zip task failed"
                    );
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
        info!(
            component = "agent",
            event = "file.unzip",
            outcome = "started",
            agent_id = %self.config.agent_id,
            task_id = %request.task_id,
            path = %request.target_dir,
            kind = %request.archive_path,
            "unzip task started"
        );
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
        let agent_id = self.config.agent_id.clone();
        tokio::spawn(async move {
            let started_at = Instant::now();
            let _ = send_task_status_direct(
                &outbound,
                TaskStatusPayload {
                    task_id: task_id.clone(),
                    kind: kinds::FILE_UNZIP_REQUEST.to_string(),
                    status: TaskStatusValue::Running,
                    path: Some(target_dir.clone()),
                    message: Some("unzip running".to_string()),
                    error: None,
                    result: None,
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
                    info!(
                        component = "agent",
                        event = "file.unzip",
                        outcome = "completed",
                        agent_id = %agent_id,
                        task_id = %task_id,
                        path = %target_dir,
                        duration_ms = started_at.elapsed().as_millis() as u64,
                        "unzip task completed"
                    );
                    let _ = send_task_status_direct(
                        &outbound,
                        TaskStatusPayload {
                            task_id,
                            kind: kinds::FILE_UNZIP_REQUEST.to_string(),
                            status: TaskStatusValue::Completed,
                            path: Some(target_dir),
                            message: Some("unzip completed".to_string()),
                            error: None,
                            result: None,
                            updated_at: OffsetDateTime::now_utc(),
                        },
                    );
                }
                Err(error) => {
                    warn!(
                        component = "agent",
                        event = "file.unzip",
                        outcome = "failed",
                        agent_id = %agent_id,
                        task_id = %error_task_id,
                        path = %target_dir,
                        error_code = ?error.code,
                        error = %error,
                        duration_ms = started_at.elapsed().as_millis() as u64,
                        "unzip task failed"
                    );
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

    fn log_result(
        &self,
        event: &str,
        task_id: Option<&str>,
        transfer_id: Option<&str>,
        started_at: Instant,
        path: Option<&str>,
        error: Option<&ApiError>,
    ) {
        match error {
            Some(error) => warn!(
                component = "agent",
                event,
                outcome = "failed",
                agent_id = %self.config.agent_id,
                task_id,
                transfer_id,
                path,
                error_code = ?error.code,
                error = %error,
                duration_ms = started_at.elapsed().as_millis() as u64,
                "agent operation failed"
            ),
            None => info!(
                component = "agent",
                event,
                outcome = "completed",
                agent_id = %self.config.agent_id,
                task_id,
                transfer_id,
                path,
                duration_ms = started_at.elapsed().as_millis() as u64,
                "agent operation completed"
            ),
        }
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
