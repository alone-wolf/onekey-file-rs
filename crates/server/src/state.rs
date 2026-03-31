use std::{collections::HashMap, sync::Arc, time::Duration};

use base64::{engine::general_purpose::STANDARD, Engine as _};
use bytes::Bytes;
use onekey_files_common::{
    kinds, AgentNode, AgentRegisterPayload, AgentStatus, ApiError, Endpoint, Envelope,
    ErrorCode, TaskErrorPayload, TaskStatusPayload, TaskStatusValue, TaskSummary,
    TransferChunk,
};
use serde::Serialize;
use serde_json::Value;
use time::OffsetDateTime;
use tokio::sync::{broadcast, mpsc, oneshot, Mutex, RwLock};
use tracing::{info, warn};
use uuid::Uuid;

use crate::{config::ServerConfig, event::ServerEvent};

type PendingRequestMap = HashMap<Uuid, oneshot::Sender<Envelope>>;
type DownloadStreamMap = HashMap<String, mpsc::Sender<std::result::Result<Bytes, ApiError>>>;
type TaskWaiterMap = HashMap<String, oneshot::Sender<TaskStatusPayload>>;

#[derive(Clone)]
pub struct AppState {
    inner: Arc<InnerState>,
}

struct InnerState {
    config: ServerConfig,
    agents: RwLock<HashMap<String, AgentSession>>,
    pending_requests: Mutex<PendingRequestMap>,
    downloads: Mutex<DownloadStreamMap>,
    task_waiters: Mutex<TaskWaiterMap>,
    tasks: RwLock<HashMap<String, TaskSummary>>,
    events: broadcast::Sender<ServerEvent>,
}

#[derive(Clone)]
pub struct AgentSession {
    pub node: AgentNode,
    pub outbound: mpsc::UnboundedSender<Envelope>,
}

impl AppState {
    pub fn new(config: ServerConfig) -> Self {
        let (events, _) = broadcast::channel(256);
        Self {
            inner: Arc::new(InnerState {
                config,
                agents: RwLock::new(HashMap::new()),
                pending_requests: Mutex::new(HashMap::new()),
                downloads: Mutex::new(HashMap::new()),
                task_waiters: Mutex::new(HashMap::new()),
                tasks: RwLock::new(HashMap::new()),
                events,
            }),
        }
    }

    pub fn config(&self) -> &ServerConfig {
        &self.inner.config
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

        info!(agent_id = node.agent_id, "agent registered");
        self.broadcast_event(kinds::AGENT_STATUS_CHANGED, &node);
    }

    pub async fn unregister_agent(&self, agent_id: &str) {
        if let Some(mut session) = self.inner.agents.write().await.remove(agent_id) {
            session.node.status = AgentStatus::Offline;
            session.node.last_seen_at = OffsetDateTime::now_utc();
            info!(agent_id, "agent disconnected");
            self.broadcast_event(kinds::AGENT_STATUS_CHANGED, &session.node);
        }
    }

    pub async fn mark_heartbeat(&self, agent_id: &str) {
        if let Some(session) = self.inner.agents.write().await.get_mut(agent_id) {
            session.node.status = AgentStatus::Online;
            session.node.last_seen_at = OffsetDateTime::now_utc();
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
            warn!(agent_id = node.agent_id, "agent heartbeat timed out");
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
        self.inner.pending_requests.lock().await.insert(request_id, tx);

        let envelope = Envelope::request(
            Endpoint::Server,
            Endpoint::Agent,
            request_id,
            kind,
            payload,
        );

        sender.send(envelope).map_err(|_| {
            ApiError::new(ErrorCode::AgentOffline, "failed to dispatch request to agent")
                .with_request_id(request_id)
        })?;

        match tokio::time::timeout(self.inner.config.request_timeout, rx).await {
            Ok(Ok(response)) => {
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
        let (tx, rx) = mpsc::channel(32);
        self.inner.downloads.lock().await.insert(transfer_id, tx);
        rx
    }

    pub async fn remove_download_stream(&self, transfer_id: &str) {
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
                let payload: AgentRegisterPayload = envelope.decode().map_err(|error| {
                    ApiError::new(ErrorCode::InvalidRequest, error.to_string())
                })?;
                let agent_id = payload.agent_id.clone();
                self.register_agent(payload, outbound.clone()).await;
                let ack = Envelope::new(
                    Endpoint::Server,
                    Endpoint::Agent,
                    kinds::SERVER_REGISTER_ACK,
                    &serde_json::json!({"ok": true}),
                );
                outbound.send(ack).map_err(|_| {
                    ApiError::new(ErrorCode::AgentOffline, "failed to send register ack")
                })?;
                Ok(Some(agent_id))
            }
            kinds::AGENT_HEARTBEAT => {
                let payload = envelope.decode::<onekey_files_common::HeartbeatPayload>().map_err(
                    |error| ApiError::new(ErrorCode::InvalidRequest, error.to_string()),
                )?;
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
                let chunk: TransferChunk = envelope.decode().map_err(|error| {
                    ApiError::new(ErrorCode::InvalidRequest, error.to_string())
                })?;
                let data: Vec<u8> = STANDARD
                    .decode(chunk.data.as_bytes())
                    .map_err(|error| ApiError::new(ErrorCode::InvalidRequest, error.to_string()))?;
                if let Some(sender) = self.inner.downloads.lock().await.get(&chunk.transfer_id).cloned()
                {
                    let _ = sender.send(Ok(Bytes::from(data))).await;
                }
                Ok(None)
            }
            kinds::TRANSFER_DOWNLOAD_END => {
                let payload: Value = envelope.decode().map_err(|error| {
                    ApiError::new(ErrorCode::InvalidRequest, error.to_string())
                })?;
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
                let payload: TaskStatusPayload = envelope.decode().map_err(|error| {
                    ApiError::new(ErrorCode::InvalidRequest, error.to_string())
                })?;
                self.store_task_status(payload.clone()).await;
                if payload.status.is_terminal() {
                    if let Some(waiter) = self.inner.task_waiters.lock().await.remove(&payload.task_id)
                    {
                        let _ = waiter.send(payload.clone());
                    }
                }
                self.broadcast_event(kinds::TASK_STATUS, &payload);
                Ok(None)
            }
            kinds::TASK_ERROR => {
                if let Some(request_id) = envelope.request_id {
                    if let Some(waiter) = self.inner.pending_requests.lock().await.remove(&request_id)
                    {
                        let _ = waiter.send(envelope);
                        return Ok(None);
                    }
                }

                let payload: TaskErrorPayload = envelope.decode().map_err(|error| {
                    ApiError::new(ErrorCode::InvalidRequest, error.to_string())
                })?;
                if let Some(task_id) = payload.task_id.clone() {
                    let status = TaskStatusPayload {
                        task_id: task_id.clone(),
                        kind: "task.error".to_string(),
                        status: TaskStatusValue::Failed,
                        path: None,
                        message: Some(payload.error.message.clone()),
                        error: Some(payload.error.clone()),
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
                    if let Some(waiter) = self.inner.pending_requests.lock().await.remove(&request_id)
                    {
                        let _ = waiter.send(envelope);
                    }
                }
                Ok(None)
            }
        }
    }

    pub async fn seed_task(&self, task_id: &str, agent_id: &str, kind: &str, path: Option<String>) {
        let summary = TaskSummary {
            task_id: task_id.to_string(),
            agent_id: agent_id.to_string(),
            kind: kind.to_string(),
            status: "accepted".to_string(),
            path,
            message: None,
            updated_at: OffsetDateTime::now_utc(),
        };
        self.inner
            .tasks
            .write()
            .await
            .insert(task_id.to_string(), summary.clone());
        self.broadcast_event("task.seeded", &summary);
    }

    pub fn broadcast_event<T: Serialize>(&self, kind: &str, payload: &T) {
        if let Ok(value) = serde_json::to_value(payload) {
            let _ = self.inner.events.send(ServerEvent::new(kind, value));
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
            updated_at: payload.updated_at,
        };
        self.inner
            .tasks
            .write()
            .await
            .insert(payload.task_id.clone(), summary);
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
