use std::{
    collections::HashMap,
    hash::{DefaultHasher, Hash, Hasher},
    path::{Path, PathBuf},
    sync::Arc,
    time::Duration,
};

use base64::{Engine as _, engine::general_purpose::STANDARD};
use bytes::Bytes;
use jsonwebtoken::{DecodingKey, EncodingKey};
use onekey_files_common::{
    AgentNode, AgentRegisterPayload, AgentStatus, ApiError, CopyRequest, DownloadAcceptResponse,
    DownloadStartRequest, Endpoint, Envelope, ErrorCode, FileOperationResponse, ManagedRoot,
    TaskErrorPayload, TaskStatusPayload, TaskStatusValue, TaskSummary, TransferChunk,
    UploadEndRequest, UploadStartRequest, kinds,
};
use serde::Serialize;
use serde_json::Value;
use time::OffsetDateTime;
use tokio::sync::{Mutex, RwLock, broadcast, mpsc, oneshot};
use tracing::{debug, info, warn};
use uuid::Uuid;

use crate::{
    config::{AuthConfig, ServerConfig, WebAuthConfig},
    event::{AcceptedTaskResponse, ServerEvent},
    task_history,
};

type PendingRequestMap = HashMap<Uuid, oneshot::Sender<Envelope>>;
type DownloadStreamMap = HashMap<String, mpsc::Sender<std::result::Result<Bytes, ApiError>>>;
type TaskWaiterMap = HashMap<String, oneshot::Sender<TaskStatusPayload>>;

#[derive(Clone)]
pub struct AppState {
    inner: Arc<InnerState>,
}

struct InnerState {
    config: ServerConfig,
    auth: RuntimeAuthState,
    agents: RwLock<HashMap<String, AgentSession>>,
    pending_requests: Mutex<PendingRequestMap>,
    downloads: Mutex<DownloadStreamMap>,
    task_waiters: Mutex<TaskWaiterMap>,
    tasks: RwLock<HashMap<String, TaskSummary>>,
    task_history: Option<TaskHistoryRuntime>,
    events: broadcast::Sender<ServerEvent>,
}

struct TaskHistoryRuntime {
    path: PathBuf,
    sender: std::sync::mpsc::Sender<TaskSummary>,
}

pub struct RuntimeAuthState {
    jwt_encoding_key: EncodingKey,
    jwt_decoding_key: DecodingKey,
    active_sessions: RwLock<HashMap<String, ActiveJwtSession>>,
    agent_tokens: HashMap<String, String>,
}

#[derive(Debug, Clone)]
pub struct ActiveJwtSession {
    pub username: String,
    pub issued_at: OffsetDateTime,
    pub expires_at: OffsetDateTime,
    pub last_seen_at: OffsetDateTime,
}

#[derive(Clone)]
pub struct AgentSession {
    pub node: AgentNode,
    pub outbound: mpsc::UnboundedSender<Envelope>,
}

impl AppState {
    pub fn new(config: ServerConfig) -> Self {
        let restored_tasks = config
            .task_history_path
            .as_ref()
            .and_then(|path| match task_history::load_task_history_map(path) {
                Ok(tasks) => {
                    info!(
                        path = %path.display(),
                        task_count = tasks.len(),
                        "loaded task history"
                    );
                    Some(tasks)
                }
                Err(error) => {
                    warn!(
                        error = %error,
                        path = %path.display(),
                        "failed to load task history, continuing with empty history"
                    );
                    None
                }
            })
            .unwrap_or_default();
        let task_history = config.task_history_path.as_ref().and_then(|path| {
            match task_history::spawn_task_history_writer(path.clone()) {
                Ok(sender) => {
                    info!(
                        path = %path.display(),
                        "task history writer started"
                    );
                    Some(TaskHistoryRuntime {
                        path: path.clone(),
                        sender,
                    })
                }
                Err(error) => {
                    warn!(
                        error = %error,
                        path = %path.display(),
                        "failed to start task history writer, continuing without persistence"
                    );
                    None
                }
            }
        });
        let (events, _) = broadcast::channel(256);
        let auth = RuntimeAuthState::new(&config.auth);
        info!(
            component = "server",
            event = "server.auth.mode",
            outcome = "configured",
            web_auth_enabled = config.auth.web_auth_enabled(),
            jwt_expires_secs = config.auth.jwt_expires.as_secs(),
            "server web auth mode configured"
        );
        info!(
            component = "server",
            event = "server.agent_auth.mode",
            outcome = "configured",
            agent_auth_enabled = config.auth.agent_auth_enabled(),
            agent_token_count = config.auth.agent_tokens.len(),
            "server agent auth mode configured"
        );
        Self {
            inner: Arc::new(InnerState {
                config,
                auth,
                agents: RwLock::new(HashMap::new()),
                pending_requests: Mutex::new(HashMap::new()),
                downloads: Mutex::new(HashMap::new()),
                task_waiters: Mutex::new(HashMap::new()),
                tasks: RwLock::new(restored_tasks),
                task_history,
                events,
            }),
        }
    }

    pub fn config(&self) -> &ServerConfig {
        &self.inner.config
    }

    pub fn auth_config(&self) -> &AuthConfig {
        &self.inner.config.auth
    }

    pub fn web_auth_config(&self) -> Option<&WebAuthConfig> {
        self.inner.config.auth.web.as_ref()
    }

    pub fn jwt_expires(&self) -> Duration {
        self.inner.config.auth.jwt_expires
    }

    pub fn jwt_encoding_key(&self) -> &EncodingKey {
        &self.inner.auth.jwt_encoding_key
    }

    pub fn jwt_decoding_key(&self) -> &DecodingKey {
        &self.inner.auth.jwt_decoding_key
    }

    pub async fn insert_active_session(&self, jti: String, session: ActiveJwtSession) {
        self.inner
            .auth
            .active_sessions
            .write()
            .await
            .insert(jti, session);
    }

    pub async fn get_active_session(&self, jti: &str) -> Option<ActiveJwtSession> {
        self.inner
            .auth
            .active_sessions
            .read()
            .await
            .get(jti)
            .cloned()
    }

    pub async fn touch_active_session(&self, jti: &str) {
        if let Some(session) = self.inner.auth.active_sessions.write().await.get_mut(jti) {
            session.last_seen_at = OffsetDateTime::now_utc();
        }
    }

    pub async fn revoke_active_session(&self, jti: &str) -> bool {
        self.inner
            .auth
            .active_sessions
            .write()
            .await
            .remove(jti)
            .is_some()
    }

    pub fn web_auth_enabled(&self) -> bool {
        self.inner.config.auth.web_auth_enabled()
    }

    pub fn agent_auth_enabled(&self) -> bool {
        self.inner.config.auth.agent_auth_enabled()
    }

    pub fn agent_token_matches(&self, agent_id: &str, token: &str) -> bool {
        self.inner
            .auth
            .agent_tokens
            .get(agent_id)
            .map(|expected| expected == token)
            .unwrap_or(false)
    }

    pub fn subscribe_events(&self) -> broadcast::Receiver<ServerEvent> {
        self.inner.events.subscribe()
    }

    pub async fn list_agents(&self) -> Vec<AgentNode> {
        let mut agents = self
            .inner
            .agents
            .read()
            .await
            .values()
            .map(|session| session.node.clone())
            .collect::<Vec<_>>();
        agents.sort_by(|a, b| a.agent_id.cmp(&b.agent_id));
        agents
    }

    pub async fn list_roots(&self) -> Vec<ManagedRoot> {
        let agents = self.list_agents().await;
        let mut roots = agents
            .iter()
            .flat_map(build_managed_roots)
            .filter(|root| root.visible)
            .collect::<Vec<_>>();
        roots.sort_by(|left, right| {
            left.agent_id
                .cmp(&right.agent_id)
                .then_with(|| left.alias.cmp(&right.alias))
        });
        roots
    }

    pub async fn get_root(&self, root_id: &str) -> Option<ManagedRoot> {
        self.list_roots()
            .await
            .into_iter()
            .find(|root| root.root_id == root_id)
    }

    pub async fn list_tasks(&self) -> Vec<TaskSummary> {
        let mut tasks = self
            .inner
            .tasks
            .read()
            .await
            .values()
            .cloned()
            .collect::<Vec<_>>();
        tasks.sort_by(|a, b| b.updated_at.cmp(&a.updated_at));
        tasks
    }

    pub async fn get_task(&self, task_id: &str) -> Option<TaskSummary> {
        self.inner.tasks.read().await.get(task_id).cloned()
    }

    pub async fn copy_virtual_paths(
        &self,
        payload: CopyRequest,
    ) -> onekey_files_common::Result<AcceptedTaskResponse> {
        let source_virtual_path = payload
            .source_virtual_paths
            .first()
            .cloned()
            .ok_or_else(|| ApiError::new(ErrorCode::InvalidRequest, "source path is required"))?;
        let source = self.resolve_virtual_path(&source_virtual_path).await?;
        let target = self
            .resolve_virtual_path(&payload.target_virtual_path)
            .await?;

        if source.agent_id == target.agent_id && source.real_path == target.real_path {
            return Err(ApiError::new(
                ErrorCode::InvalidRequest,
                "source and target path must be different",
            ));
        }

        if target.root.readonly {
            return Err(ApiError::new(
                ErrorCode::PermissionDenied,
                "target root is readonly",
            ));
        }

        if !target
            .root
            .capabilities
            .iter()
            .any(|capability| capability == "upload")
        {
            return Err(ApiError::new(
                ErrorCode::UnsupportedOperation,
                "target root does not allow upload",
            ));
        }

        let task_id = Uuid::new_v4().to_string();
        let transfer_id = Uuid::new_v4().to_string();

        self.seed_task_summary(TaskSummary {
            task_id: task_id.clone(),
            agent_id: target.agent_id.clone(),
            kind: "fs.copy".to_string(),
            status: "accepted".to_string(),
            path: Some(target.real_path.clone()),
            message: Some("copy accepted".to_string()),
            source_agent_id: Some(source.agent_id.clone()),
            target_agent_id: Some(target.agent_id.clone()),
            source_virtual_paths: Some(payload.source_virtual_paths.clone()),
            target_virtual_path: Some(payload.target_virtual_path.clone()),
            result: None,
            updated_at: OffsetDateTime::now_utc(),
        })
        .await;

        self.store_task_status(TaskStatusPayload {
            task_id: task_id.clone(),
            kind: "fs.copy".to_string(),
            status: TaskStatusValue::Running,
            path: Some(target.real_path.clone()),
            message: Some("copy running".to_string()),
            error: None,
            result: None,
            updated_at: OffsetDateTime::now_utc(),
        })
        .await;

        let mut download_rx = self.register_download_stream(transfer_id.clone()).await;

        let upload_start = UploadStartRequest {
            task_id: task_id.clone(),
            transfer_id: transfer_id.clone(),
            path: target.real_path.clone(),
            overwrite: payload.overwrite,
        };
        if let Err(error) = self
            .send_request_typed::<_, FileOperationResponse>(
                &target.agent_id,
                kinds::TRANSFER_UPLOAD_START,
                &upload_start,
            )
            .await
        {
            self.remove_download_stream(&transfer_id).await;
            self.fail_task(&task_id, error.clone()).await;
            return Err(error);
        }

        let download_start = DownloadStartRequest {
            task_id: task_id.clone(),
            transfer_id: transfer_id.clone(),
            path: source.real_path.clone(),
        };
        if let Err(error) = self
            .send_request_typed::<_, DownloadAcceptResponse>(
                &source.agent_id,
                kinds::TRANSFER_DOWNLOAD_START,
                &download_start,
            )
            .await
        {
            self.remove_download_stream(&transfer_id).await;
            self.fail_task(&task_id, error.clone()).await;
            return Err(error);
        }

        let mut seq = 0_u64;
        while let Some(next) = download_rx.recv().await {
            let bytes = next?;
            let chunk = TransferChunk {
                transfer_id: transfer_id.clone(),
                seq,
                eof: false,
                data: STANDARD.encode(bytes.as_ref()),
            };
            seq += 1;
            let envelope = Envelope::new(
                Endpoint::Server,
                Endpoint::Agent,
                kinds::TRANSFER_UPLOAD_CHUNK,
                &chunk,
            );
            if let Err(error) = self
                .send_envelope_to_agent(&target.agent_id, envelope)
                .await
            {
                self.fail_task(&task_id, error.clone()).await;
                return Err(error);
            }
        }

        let upload_end = UploadEndRequest {
            task_id: task_id.clone(),
            transfer_id,
        };
        let envelope = Envelope::new(
            Endpoint::Server,
            Endpoint::Agent,
            kinds::TRANSFER_UPLOAD_END,
            &upload_end,
        );
        if let Err(error) = self
            .send_envelope_to_agent(&target.agent_id, envelope)
            .await
        {
            self.fail_task(&task_id, error.clone()).await;
            return Err(error);
        }

        if let Err(error) = self
            .wait_for_task(&task_id, self.config().request_timeout * 3)
            .await
        {
            self.fail_task(&task_id, error.clone()).await;
            return Err(error);
        }

        Ok(AcceptedTaskResponse {
            task_id,
            status: "accepted".to_string(),
        })
    }

    pub async fn resolve_virtual_path(
        &self,
        virtual_path: &str,
    ) -> onekey_files_common::Result<ResolvedVirtualPath> {
        let normalized = normalize_virtual_path(virtual_path);
        let parts = normalized
            .split('/')
            .filter(|part| !part.is_empty())
            .collect::<Vec<_>>();

        if parts.len() < 3 || parts[0] != "agents" {
            return Err(ApiError::new(
                ErrorCode::InvalidPath,
                "virtual path must match /agents/{agent_id}/{root_alias}/...",
            ));
        }

        let agent_id = parts[1].to_string();
        let root_alias = parts[2];
        let root = self
            .list_roots()
            .await
            .into_iter()
            .find(|item| item.agent_id == agent_id && item.alias == root_alias)
            .ok_or_else(|| ApiError::new(ErrorCode::FileNotFound, "root not found"))?;

        let relative_path = if parts.len() > 3 {
            parts[3..].join("/")
        } else {
            String::new()
        };
        let real_path = if relative_path.is_empty() {
            root.real_path.clone()
        } else {
            format!("{}/{}", root.real_path.trim_end_matches('/'), relative_path)
        };

        Ok(ResolvedVirtualPath {
            agent_id,
            root,
            relative_path,
            real_path,
            virtual_path: normalized,
        })
    }

    pub async fn register_agent(
        &self,
        payload: AgentRegisterPayload,
        outbound: mpsc::UnboundedSender<Envelope>,
    ) {
        let node = AgentNode {
            agent_id: payload.agent_id.clone(),
            display_name: payload.display_name,
            hostname: payload.hostname,
            os: payload.os,
            arch: payload.arch,
            version: payload.version,
            status: AgentStatus::Online,
            last_seen_at: OffsetDateTime::now_utc(),
            capabilities: payload.capabilities,
            root_dirs: payload.root_dirs,
        };

        self.inner.agents.write().await.insert(
            node.agent_id.clone(),
            AgentSession {
                node: node.clone(),
                outbound,
            },
        );

        info!(
            component = "server",
            event = "agent.register",
            outcome = "accepted",
            agent_id = %node.agent_id,
            root_dirs_count = node.root_dirs.len(),
            "agent registered"
        );
        self.broadcast_event(kinds::AGENT_STATUS_CHANGED, &node);
    }

    pub async fn unregister_agent(&self, agent_id: &str) {
        if let Some(mut session) = self.inner.agents.write().await.remove(agent_id) {
            session.node.status = AgentStatus::Offline;
            session.node.last_seen_at = OffsetDateTime::now_utc();
            info!(
                component = "server",
                event = "agent.connection",
                outcome = "disconnected",
                agent_id = %agent_id,
                "agent disconnected"
            );
            self.broadcast_event(kinds::AGENT_STATUS_CHANGED, &session.node);
        }
    }

    pub async fn mark_heartbeat(&self, agent_id: &str) {
        if let Some(session) = self.inner.agents.write().await.get_mut(agent_id) {
            session.node.status = AgentStatus::Online;
            session.node.last_seen_at = OffsetDateTime::now_utc();
            debug!(
                component = "server",
                event = "agent.heartbeat",
                outcome = "received",
                agent_id = %agent_id,
                "agent heartbeat received"
            );
        }
    }

    pub async fn expire_stale_agents(&self) {
        let now = OffsetDateTime::now_utc();
        let timeout = self.inner.config.heartbeat_timeout;
        let mut expired = Vec::new();

        {
            let mut agents = self.inner.agents.write().await;
            for session in agents.values_mut() {
                let age = now - session.node.last_seen_at;
                if age.whole_seconds().is_positive() && age.unsigned_abs() > timeout {
                    if session.node.status != AgentStatus::Offline {
                        session.node.status = AgentStatus::Offline;
                        expired.push(session.node.clone());
                    }
                }
            }
        }

        for node in expired {
            warn!(
                component = "server",
                event = "agent.heartbeat",
                outcome = "timeout",
                agent_id = %node.agent_id,
                "agent heartbeat timed out"
            );
            self.broadcast_event(kinds::AGENT_STATUS_CHANGED, &node);
        }
    }

    pub async fn send_request<Req: Serialize>(
        &self,
        agent_id: &str,
        kind: &str,
        payload: &Req,
    ) -> onekey_files_common::Result<Envelope> {
        let sender = self.agent_sender(agent_id).await?;
        let request_id = Uuid::new_v4();
        let (tx, rx) = oneshot::channel();
        self.inner
            .pending_requests
            .lock()
            .await
            .insert(request_id, tx);

        let envelope =
            Envelope::request(Endpoint::Server, Endpoint::Agent, request_id, kind, payload);

        info!(
            component = "server",
            event = "agent.request",
            outcome = "forwarded",
            agent_id = %agent_id,
            kind = %kind,
            request_id = %request_id,
            "forwarding request to agent"
        );

        sender.send(envelope).map_err(|_| {
            ApiError::new(
                ErrorCode::AgentOffline,
                "failed to dispatch request to agent",
            )
            .with_request_id(request_id)
        })?;

        match tokio::time::timeout(self.inner.config.request_timeout, rx).await {
            Ok(Ok(response)) => {
                info!(
                    component = "server",
                    event = "agent.response",
                    outcome = "received",
                    agent_id = %agent_id,
                    kind = %response.kind,
                    request_id = %request_id,
                    "received response from agent"
                );
                if response.kind == kinds::TASK_ERROR {
                    let payload: TaskErrorPayload = response.decode().map_err(|error| {
                        ApiError::new(ErrorCode::InternalError, error.to_string())
                            .with_request_id(request_id)
                    })?;
                    Err(payload.error)
                } else {
                    Ok(response)
                }
            }
            Ok(Err(_)) => Err(ApiError::new(
                ErrorCode::InternalError,
                "request channel closed before response",
            )
            .with_request_id(request_id)),
            Err(_) => {
                self.inner.pending_requests.lock().await.remove(&request_id);
                warn!(
                    component = "server",
                    event = "agent.request",
                    outcome = "timeout",
                    agent_id = %agent_id,
                    kind = %kind,
                    request_id = %request_id,
                    "request to agent timed out"
                );
                Err(ApiError::new(ErrorCode::Timeout, "request timed out")
                    .with_request_id(request_id))
            }
        }
    }

    pub async fn send_request_typed<Req: Serialize, Resp: for<'de> serde::Deserialize<'de>>(
        &self,
        agent_id: &str,
        kind: &str,
        payload: &Req,
    ) -> onekey_files_common::Result<Resp> {
        let response = self.send_request(agent_id, kind, payload).await?;
        response
            .decode()
            .map_err(|error| ApiError::new(ErrorCode::InternalError, error.to_string()))
    }

    pub async fn send_envelope_to_agent(
        &self,
        agent_id: &str,
        envelope: Envelope,
    ) -> onekey_files_common::Result<()> {
        info!(
            component = "server",
            event = "agent.envelope",
            outcome = "forwarded",
            agent_id = %agent_id,
            kind = %envelope.kind,
            transfer_id = envelope
                .payload
                .get("transfer_id")
                .and_then(|value| value.as_str()),
            "forwarding streaming envelope to agent"
        );
        let sender = self.agent_sender(agent_id).await?;
        sender.send(envelope).map_err(|_| {
            ApiError::new(
                ErrorCode::AgentOffline,
                "failed to send streaming envelope to agent",
            )
        })
    }

    pub async fn register_download_stream(
        &self,
        transfer_id: impl Into<String>,
    ) -> mpsc::Receiver<std::result::Result<Bytes, ApiError>> {
        let transfer_id = transfer_id.into();
        info!(
            component = "server",
            event = "transfer.stream",
            outcome = "opened",
            transfer_id = %transfer_id,
            "registered download stream"
        );
        let (tx, rx) = mpsc::channel(32);
        self.inner.downloads.lock().await.insert(transfer_id, tx);
        rx
    }

    pub async fn remove_download_stream(&self, transfer_id: &str) {
        info!(
            component = "server",
            event = "transfer.stream",
            outcome = "closed",
            transfer_id = %transfer_id,
            "removed download stream"
        );
        self.inner.downloads.lock().await.remove(transfer_id);
    }

    pub async fn wait_for_task(
        &self,
        task_id: &str,
        timeout: Duration,
    ) -> onekey_files_common::Result<TaskStatusPayload> {
        if let Some(existing) = self.get_task(task_id).await {
            if existing.status == "completed"
                || existing.status == "failed"
                || existing.status == "cancelled"
            {
                return Ok(TaskStatusPayload {
                    task_id: existing.task_id,
                    kind: existing.kind,
                    status: match existing.status.as_str() {
                        "completed" => TaskStatusValue::Completed,
                        "cancelled" => TaskStatusValue::Cancelled,
                        _ => TaskStatusValue::Failed,
                    },
                    path: existing.path,
                    message: existing.message,
                    error: None,
                    result: existing.result,
                    updated_at: existing.updated_at,
                });
            }
        }

        let (tx, rx) = oneshot::channel();
        self.inner
            .task_waiters
            .lock()
            .await
            .insert(task_id.to_string(), tx);

        match tokio::time::timeout(timeout, rx).await {
            Ok(Ok(payload)) => Ok(payload),
            Ok(Err(_)) => Err(ApiError::new(
                ErrorCode::InternalError,
                "task waiter closed unexpectedly",
            )),
            Err(_) => {
                self.inner.task_waiters.lock().await.remove(task_id);
                Err(ApiError::new(ErrorCode::Timeout, "task wait timed out"))
            }
        }
    }

    pub async fn handle_agent_envelope(
        &self,
        envelope: Envelope,
        outbound: mpsc::UnboundedSender<Envelope>,
    ) -> onekey_files_common::Result<Option<String>> {
        match envelope.kind.as_str() {
            kinds::AGENT_REGISTER => {
                let payload: AgentRegisterPayload = envelope
                    .decode()
                    .map_err(|error| ApiError::new(ErrorCode::InvalidRequest, error.to_string()))?;
                let agent_id = payload.agent_id.clone();
                info!(
                    component = "server",
                    event = "agent.register",
                    outcome = "attempt",
                    agent_id = %agent_id,
                    token_present = payload.auth.is_some(),
                    "processing agent register"
                );
                if self.agent_auth_enabled() {
                    let auth = payload.auth.clone().ok_or_else(|| {
                        ApiError::new(
                            ErrorCode::AgentUnauthorized,
                            "agent token is required for registration",
                        )
                    })?;
                    if auth.scheme.to_ascii_lowercase() != "bearer" {
                        let error = ApiError::new(
                            ErrorCode::AgentUnauthorized,
                            "unsupported agent auth scheme",
                        );
                        warn!(
                            component = "server",
                            event = "agent.register",
                            outcome = "rejected",
                            agent_id = %agent_id,
                            error_code = ?error.code,
                            "unsupported agent auth scheme"
                        );
                        let _ = outbound.send(Envelope::new(
                            Endpoint::Server,
                            Endpoint::Agent,
                            kinds::SERVER_REGISTER_ACK,
                            &serde_json::json!({
                                "accepted": false,
                                "error": {
                                    "code": "agent_unauthorized",
                                    "message": error.message,
                                }
                            }),
                        ));
                        return Err(error);
                    }
                    if !self.agent_token_matches(&agent_id, &auth.token) {
                        let error =
                            ApiError::new(ErrorCode::AgentUnauthorized, "agent token rejected");
                        warn!(
                            component = "server",
                            event = "agent.register",
                            outcome = "rejected",
                            agent_id = %agent_id,
                            error_code = ?error.code,
                            "agent token rejected"
                        );
                        let _ = outbound.send(Envelope::new(
                            Endpoint::Server,
                            Endpoint::Agent,
                            kinds::SERVER_REGISTER_ACK,
                            &serde_json::json!({
                                "accepted": false,
                                "error": {
                                    "code": "agent_unauthorized",
                                    "message": error.message,
                                }
                            }),
                        ));
                        return Err(error);
                    }
                }
                self.register_agent(payload, outbound.clone()).await;
                let ack = Envelope::new(
                    Endpoint::Server,
                    Endpoint::Agent,
                    kinds::SERVER_REGISTER_ACK,
                    &serde_json::json!({"accepted": true, "ok": true}),
                );
                outbound.send(ack).map_err(|_| {
                    ApiError::new(ErrorCode::AgentOffline, "failed to send register ack")
                })?;
                Ok(Some(agent_id))
            }
            kinds::AGENT_HEARTBEAT => {
                let payload = envelope
                    .decode::<onekey_files_common::HeartbeatPayload>()
                    .map_err(|error| ApiError::new(ErrorCode::InvalidRequest, error.to_string()))?;
                self.mark_heartbeat(&payload.agent_id).await;
                let ack = Envelope::new(
                    Endpoint::Server,
                    Endpoint::Agent,
                    kinds::SERVER_HEARTBEAT_ACK,
                    &serde_json::json!({"agent_id": payload.agent_id}),
                );
                outbound.send(ack).map_err(|_| {
                    ApiError::new(ErrorCode::AgentOffline, "failed to send heartbeat ack")
                })?;
                Ok(None)
            }
            kinds::TRANSFER_DOWNLOAD_CHUNK => {
                let chunk: TransferChunk = envelope
                    .decode()
                    .map_err(|error| ApiError::new(ErrorCode::InvalidRequest, error.to_string()))?;
                let data: Vec<u8> = STANDARD
                    .decode(chunk.data.as_bytes())
                    .map_err(|error| ApiError::new(ErrorCode::InvalidRequest, error.to_string()))?;
                if let Some(sender) = self
                    .inner
                    .downloads
                    .lock()
                    .await
                    .get(&chunk.transfer_id)
                    .cloned()
                {
                    let _ = sender.send(Ok(Bytes::from(data))).await;
                }
                Ok(None)
            }
            kinds::TRANSFER_DOWNLOAD_END => {
                let payload: Value = envelope
                    .decode()
                    .map_err(|error| ApiError::new(ErrorCode::InvalidRequest, error.to_string()))?;
                if let Some(transfer_id) = payload.get("transfer_id").and_then(Value::as_str) {
                    self.remove_download_stream(transfer_id).await;
                }
                Ok(None)
            }
            kinds::TRANSFER_PROGRESS => {
                self.broadcast_event(kinds::TRANSFER_PROGRESS, &envelope.payload);
                Ok(None)
            }
            kinds::TASK_STATUS => {
                let payload: TaskStatusPayload = envelope
                    .decode()
                    .map_err(|error| ApiError::new(ErrorCode::InvalidRequest, error.to_string()))?;
                self.store_task_status(payload.clone()).await;
                if payload.status.is_terminal() {
                    if let Some(waiter) = self
                        .inner
                        .task_waiters
                        .lock()
                        .await
                        .remove(&payload.task_id)
                    {
                        let _ = waiter.send(payload.clone());
                    }
                }
                self.broadcast_event(kinds::TASK_STATUS, &payload);
                self.broadcast_event(kinds::TASK_STATUS_CHANGED, &payload);
                Ok(None)
            }
            kinds::TASK_ERROR => {
                if let Some(request_id) = envelope.request_id {
                    if let Some(waiter) =
                        self.inner.pending_requests.lock().await.remove(&request_id)
                    {
                        let _ = waiter.send(envelope);
                        return Ok(None);
                    }
                }

                let payload: TaskErrorPayload = envelope
                    .decode()
                    .map_err(|error| ApiError::new(ErrorCode::InvalidRequest, error.to_string()))?;
                if let Some(task_id) = payload.task_id.clone() {
                    let status = TaskStatusPayload {
                        task_id: task_id.clone(),
                        kind: "task.error".to_string(),
                        status: TaskStatusValue::Failed,
                        path: None,
                        message: Some(payload.error.message.clone()),
                        error: Some(payload.error.clone()),
                        result: None,
                        updated_at: OffsetDateTime::now_utc(),
                    };
                    self.store_task_status(status.clone()).await;
                    if let Some(waiter) = self.inner.task_waiters.lock().await.remove(&task_id) {
                        let _ = waiter.send(status.clone());
                    }
                    self.broadcast_event(kinds::TASK_ERROR, &payload);
                }
                Ok(None)
            }
            _ => {
                if let Some(request_id) = envelope.request_id {
                    if let Some(waiter) =
                        self.inner.pending_requests.lock().await.remove(&request_id)
                    {
                        let _ = waiter.send(envelope);
                    }
                }
                Ok(None)
            }
        }
    }

    pub async fn seed_task(&self, task_id: &str, agent_id: &str, kind: &str, path: Option<String>) {
        self.seed_task_summary(TaskSummary {
            task_id: task_id.to_string(),
            agent_id: agent_id.to_string(),
            kind: kind.to_string(),
            status: "accepted".to_string(),
            path,
            message: None,
            source_agent_id: None,
            target_agent_id: None,
            source_virtual_paths: None,
            target_virtual_path: None,
            result: None,
            updated_at: OffsetDateTime::now_utc(),
        })
        .await;
    }

    pub async fn seed_task_summary(&self, summary: TaskSummary) {
        let log_path = summary.path.clone();
        self.inner
            .tasks
            .write()
            .await
            .insert(summary.task_id.clone(), summary.clone());
        self.persist_task_summary(&summary);
        info!(
            component = "server",
            event = "task.seeded",
            outcome = "accepted",
            task_id = %summary.task_id,
            agent_id = %summary.agent_id,
            kind = %summary.kind,
            path = log_path.as_deref(),
            "task seeded"
        );
        self.broadcast_event("task.seeded", &summary);
    }

    pub async fn fail_task(&self, task_id: &str, error: ApiError) {
        let payload = TaskErrorPayload {
            task_id: Some(task_id.to_string()),
            error: error.clone(),
        };
        let status = TaskStatusPayload {
            task_id: task_id.to_string(),
            kind: "task.error".to_string(),
            status: TaskStatusValue::Failed,
            path: None,
            message: Some(error.message.clone()),
            error: Some(error),
            result: None,
            updated_at: OffsetDateTime::now_utc(),
        };
        self.store_task_status(status.clone()).await;
        if let Some(waiter) = self.inner.task_waiters.lock().await.remove(task_id) {
            let _ = waiter.send(status);
        }
        warn!(
            component = "server",
            event = "task.status",
            outcome = "failed",
            task_id = %task_id,
            error_code = ?payload.error.code,
            error = %payload.error,
            "task failed"
        );
        self.broadcast_event(kinds::TASK_ERROR, &payload);
    }

    pub fn broadcast_event<T: Serialize>(&self, kind: &str, payload: &T) {
        if let Ok(value) = serde_json::to_value(payload) {
            let _ = self.inner.events.send(ServerEvent::new(kind, value));
        }
    }

    fn persist_task_summary(&self, summary: &TaskSummary) {
        let Some(task_history) = self.inner.task_history.as_ref() else {
            return;
        };

        if let Err(error) = task_history.sender.send(summary.clone()) {
            warn!(
                error = %error,
                path = %task_history.path.display(),
                task_id = %summary.task_id,
                "failed to persist task history snapshot"
            );
        }
    }

    async fn store_task_status(&self, payload: TaskStatusPayload) {
        let existing = self.inner.tasks.read().await.get(&payload.task_id).cloned();
        let summary = TaskSummary {
            task_id: payload.task_id.clone(),
            agent_id: existing
                .as_ref()
                .map(|item| item.agent_id.clone())
                .unwrap_or_default(),
            kind: if payload.kind == "task.error" {
                existing
                    .as_ref()
                    .map(|item| item.kind.clone())
                    .unwrap_or_else(|| payload.kind.clone())
            } else {
                payload.kind.clone()
            },
            status: serde_json::to_value(&payload.status)
                .ok()
                .and_then(|value| value.as_str().map(ToOwned::to_owned))
                .unwrap_or_else(|| "unknown".to_string()),
            path: payload
                .path
                .clone()
                .or_else(|| existing.as_ref().and_then(|item| item.path.clone())),
            message: payload.message.clone(),
            source_agent_id: existing
                .as_ref()
                .and_then(|item| item.source_agent_id.clone()),
            target_agent_id: existing
                .as_ref()
                .and_then(|item| item.target_agent_id.clone()),
            source_virtual_paths: existing
                .as_ref()
                .and_then(|item| item.source_virtual_paths.clone()),
            target_virtual_path: existing
                .as_ref()
                .and_then(|item| item.target_virtual_path.clone()),
            result: payload
                .result
                .clone()
                .or_else(|| existing.as_ref().and_then(|item| item.result.clone())),
            updated_at: payload.updated_at,
        };
        self.inner
            .tasks
            .write()
            .await
            .insert(payload.task_id.clone(), summary.clone());
        self.persist_task_summary(&summary);
        info!(
            component = "server",
            event = "task.status",
            outcome = "updated",
            task_id = %payload.task_id,
            kind = %payload.kind,
            path = payload.path.as_deref(),
            status = ?payload.status,
            "task status updated"
        );
    }

    async fn agent_sender(
        &self,
        agent_id: &str,
    ) -> onekey_files_common::Result<mpsc::UnboundedSender<Envelope>> {
        self.inner
            .agents
            .read()
            .await
            .get(agent_id)
            .map(|session| session.outbound.clone())
            .ok_or_else(|| ApiError::new(ErrorCode::AgentOffline, "target agent is offline"))
    }
}

#[derive(Debug, Clone)]
pub struct ResolvedVirtualPath {
    pub agent_id: String,
    pub root: ManagedRoot,
    pub relative_path: String,
    pub real_path: String,
    pub virtual_path: String,
}

impl RuntimeAuthState {
    fn new(config: &AuthConfig) -> Self {
        let secret = generate_runtime_jwt_secret();
        Self {
            jwt_encoding_key: EncodingKey::from_secret(&secret),
            jwt_decoding_key: DecodingKey::from_secret(&secret),
            active_sessions: RwLock::new(HashMap::new()),
            agent_tokens: config.agent_tokens.clone(),
        }
    }
}

fn generate_runtime_jwt_secret() -> Vec<u8> {
    let mut secret = Vec::with_capacity(64);
    for _ in 0..4 {
        secret.extend_from_slice(Uuid::new_v4().as_bytes());
    }
    secret
}

fn build_managed_roots(agent: &AgentNode) -> Vec<ManagedRoot> {
    let mut paths = agent.root_dirs.clone();
    paths.sort();

    let mut alias_counts = HashMap::<String, usize>::new();
    paths
        .into_iter()
        .map(|real_path| {
            let normalized_real_path = normalize_real_path(&real_path);
            let base_alias = root_alias_base(&normalized_real_path);
            let count = alias_counts.entry(base_alias.clone()).or_insert(0);
            *count += 1;
            let alias = if *count == 1 {
                base_alias
            } else {
                format!("{base_alias}-{}", *count)
            };
            ManagedRoot {
                root_id: build_root_id(&agent.agent_id, &normalized_real_path),
                agent_id: agent.agent_id.clone(),
                alias: alias.clone(),
                display_name: root_display_name(&normalized_real_path),
                real_path: normalized_real_path,
                virtual_path_prefix: format!("/agents/{}/{}", agent.agent_id, alias),
                readonly: !has_any_write_capability(&agent.capabilities),
                visible: true,
                capabilities: agent.capabilities.clone(),
            }
        })
        .collect()
}

fn build_root_id(agent_id: &str, real_path: &str) -> String {
    let mut hasher = DefaultHasher::new();
    normalize_real_path(real_path).hash(&mut hasher);
    format!("{}-{:016x}", slug_token(agent_id), hasher.finish())
}

fn root_alias_base(real_path: &str) -> String {
    let base_name = Path::new(real_path)
        .file_name()
        .and_then(|item| item.to_str())
        .filter(|value| !value.is_empty())
        .unwrap_or_else(|| {
            if real_path == "/" {
                "root"
            } else {
                real_path
                    .trim_matches('/')
                    .rsplit('/')
                    .next()
                    .unwrap_or("root")
            }
        });
    let slug = slug_token(base_name);
    if slug.is_empty() {
        "root".to_string()
    } else {
        slug
    }
}

fn root_display_name(real_path: &str) -> String {
    if real_path == "/" {
        "/".to_string()
    } else {
        Path::new(real_path)
            .file_name()
            .and_then(|item| item.to_str())
            .filter(|value| !value.is_empty())
            .unwrap_or(real_path)
            .to_string()
    }
}

fn slug_token(value: &str) -> String {
    let mut slug = String::new();
    let mut previous_dash = false;
    for ch in value.chars() {
        let lower = ch.to_ascii_lowercase();
        if lower.is_ascii_alphanumeric() {
            slug.push(lower);
            previous_dash = false;
        } else if !previous_dash {
            slug.push('-');
            previous_dash = true;
        }
    }
    slug.trim_matches('-').to_string()
}

fn normalize_real_path(path: &str) -> String {
    let trimmed = path.trim();
    if trimmed.is_empty() {
        return "/".to_string();
    }

    let replaced = trimmed.replace('\\', "/");
    let segments = replaced
        .split('/')
        .filter(|segment| !segment.is_empty())
        .collect::<Vec<_>>();
    let has_drive = segments
        .first()
        .map(|segment| segment.ends_with(':'))
        .unwrap_or(false);

    if trimmed.starts_with('/') {
        format!("/{}", segments.join("/"))
    } else if has_drive {
        segments.join("/")
    } else {
        format!("/{}", segments.join("/"))
    }
}

fn normalize_virtual_path(path: &str) -> String {
    let trimmed = path.trim();
    let segments = trimmed
        .split('/')
        .filter(|segment| !segment.is_empty())
        .collect::<Vec<_>>();
    format!("/{}", segments.join("/"))
}

fn has_any_write_capability(capabilities: &[String]) -> bool {
    capabilities.iter().any(|capability| {
        matches!(
            capability.as_str(),
            "mkdir" | "rename" | "move" | "delete" | "upload" | "zip" | "unzip"
        )
    })
}

#[cfg(test)]
mod tests {
    use std::{fs, time::Duration as StdDuration};

    use onekey_files_common::{ErrorCode, TaskStatusPayload, TaskStatusValue};
    use serde_json::json;
    use tempfile::tempdir;
    use time::OffsetDateTime;

    use super::{AppState, ServerConfig, task_history};

    fn history_config(path: std::path::PathBuf) -> ServerConfig {
        let mut config = ServerConfig::default();
        config.task_history_path = Some(path);
        config
    }

    async fn wait_for_record_count(path: &std::path::Path, expected: usize) {
        for _ in 0..40 {
            let records = task_history::load_task_history(path).unwrap();
            if records.len() >= expected {
                return;
            }
            tokio::time::sleep(StdDuration::from_millis(25)).await;
        }
        panic!(
            "timed out waiting for task history records at {}",
            path.display()
        );
    }

    #[tokio::test]
    async fn app_state_restores_tasks_from_history() {
        let dir = tempdir().unwrap();
        let path = dir.path().join("task-history.jsonl");
        let record = task_history::TaskHistoryRecord::from_task(onekey_files_common::TaskSummary {
            task_id: "task-restored".to_string(),
            agent_id: "agent-1".to_string(),
            kind: "hash.compute".to_string(),
            status: "completed".to_string(),
            path: Some("/tmp/restored.bin".to_string()),
            message: Some("done".to_string()),
            source_agent_id: None,
            target_agent_id: None,
            source_virtual_paths: None,
            target_virtual_path: None,
            result: Some(json!({"sha256": "restored"})),
            updated_at: OffsetDateTime::from_unix_timestamp(10).unwrap(),
        });
        fs::write(
            &path,
            format!("{}\n", serde_json::to_string(&record).unwrap()),
        )
        .unwrap();

        let state = AppState::new(history_config(path));

        let restored = state.get_task("task-restored").await.unwrap();
        assert_eq!(restored.status, "completed");
        assert_eq!(restored.result, Some(json!({"sha256": "restored"})));

        let tasks = state.list_tasks().await;
        assert_eq!(tasks.len(), 1);
        assert_eq!(tasks[0].task_id, "task-restored");
    }

    #[tokio::test]
    async fn app_state_appends_seed_status_and_fail_records() {
        let dir = tempdir().unwrap();
        let path = dir.path().join("task-history.jsonl");
        let state = AppState::new(history_config(path.clone()));

        state
            .seed_task(
                "task-hash",
                "agent-1",
                "hash.compute",
                Some("/tmp/hash.bin".to_string()),
            )
            .await;
        state
            .store_task_status(TaskStatusPayload {
                task_id: "task-hash".to_string(),
                kind: "hash.compute".to_string(),
                status: TaskStatusValue::Completed,
                path: None,
                message: Some("hash ready".to_string()),
                error: None,
                result: Some(json!({"sha256": "abc123"})),
                updated_at: OffsetDateTime::from_unix_timestamp(20).unwrap(),
            })
            .await;
        state
            .fail_task(
                "task-failed",
                onekey_files_common::ApiError::new(ErrorCode::InternalError, "dispatch failed"),
            )
            .await;

        wait_for_record_count(&path, 3).await;

        let records = task_history::load_task_history(&path).unwrap();
        assert_eq!(records.len(), 3);
        assert_eq!(records[0].task.task_id, "task-hash");
        assert_eq!(records[0].task.status, "accepted");
        assert_eq!(records[1].task.task_id, "task-hash");
        assert_eq!(records[1].task.status, "completed");
        assert_eq!(records[1].task.result, Some(json!({"sha256": "abc123"})));
        assert_eq!(records[2].task.task_id, "task-failed");
        assert_eq!(records[2].task.status, "failed");

        let restored = task_history::load_task_history_map(&path).unwrap();
        assert_eq!(restored.get("task-hash").unwrap().status, "completed");
        assert_eq!(
            restored.get("task-hash").unwrap().result,
            Some(json!({"sha256": "abc123"}))
        );
        assert_eq!(restored.get("task-failed").unwrap().status, "failed");
    }
}
