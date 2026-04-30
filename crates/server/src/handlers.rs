use std::{io, time::Instant};

use axum::{
    Json,
    body::Body,
    extract::{
        Extension, Path, Query, State,
        ws::{Message, WebSocket, WebSocketUpgrade},
    },
    http::{HeaderMap, HeaderValue, StatusCode, header},
    response::{IntoResponse, Response},
};
use base64::Engine as _;
use futures::{SinkExt, StreamExt};
use onekey_files_common::{
    ApiError, AppAuthConfig, AppConfigResponse, CopyRequest, CurrentUser, DeleteRequest,
    DownloadAcceptResponse, DownloadStartRequest, DownloadZipRequest, Endpoint, Envelope,
    ErrorCode, EventAuthMessage, FileListRequest, FileListResponse, FileOperationResponse,
    FileSearchRequest, FileSearchResponse, FileStatRequest, FileStatResponse, HashRequest,
    LoginResponse, ManagedRoot, MkdirRequest, MoveRequest, RenameRequest,
    StreamingZipDownloadAcceptResponse, StreamingZipDownloadStartRequest, TaskStatusPayload,
    TaskSummary, TransferChunk, UnzipRequest, UploadEndRequest, UploadStartRequest, ZipRequest,
    kinds,
};
use serde::Deserialize;
use time::OffsetDateTime;
use tokio_stream::wrappers::ReceiverStream;
use tracing::{info, warn};
use uuid::Uuid;

use crate::{
    auth::{self, AuthenticatedUser},
    event::{AcceptedTaskResponse, TaskListResponse},
    state::AppState,
};

#[derive(Debug)]
pub struct AppError(pub ApiError);

impl From<ApiError> for AppError {
    fn from(value: ApiError) -> Self {
        Self(value)
    }
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let status = match self.0.code {
            ErrorCode::Unauthorized
            | ErrorCode::InvalidToken
            | ErrorCode::TokenExpired
            | ErrorCode::AgentUnauthorized => StatusCode::UNAUTHORIZED,
            ErrorCode::InvalidConfiguration => StatusCode::INTERNAL_SERVER_ERROR,
            ErrorCode::AgentOffline => StatusCode::BAD_GATEWAY,
            ErrorCode::InvalidPath
            | ErrorCode::InvalidRequest
            | ErrorCode::NotADirectory
            | ErrorCode::NotAFile
            | ErrorCode::UnsupportedOperation => StatusCode::BAD_REQUEST,
            ErrorCode::FileNotFound => StatusCode::NOT_FOUND,
            ErrorCode::PermissionDenied => StatusCode::FORBIDDEN,
            ErrorCode::AlreadyExists => StatusCode::CONFLICT,
            ErrorCode::Timeout => StatusCode::GATEWAY_TIMEOUT,
            _ => StatusCode::INTERNAL_SERVER_ERROR,
        };

        (status, Json(self.0)).into_response()
    }
}

#[derive(Debug, Deserialize)]
pub struct PathQuery {
    pub path: String,
}

#[derive(Debug, Deserialize)]
pub struct FileSearchApiRequest {
    pub agent_id: String,
    #[serde(flatten)]
    pub search: FileSearchRequest,
}

pub async fn healthz() -> Json<serde_json::Value> {
    Json(serde_json::json!({"ok": true, "time": OffsetDateTime::now_utc()}))
}

pub async fn auth_login(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Json<LoginResponse>, AppError> {
    let response = auth::login_with_basic_headers(&state, &headers).await?;
    Ok(Json(response))
}

pub async fn auth_me(
    State(state): State<AppState>,
    user: Option<Extension<AuthenticatedUser>>,
) -> Result<Json<CurrentUser>, AppError> {
    if !state.web_auth_enabled() {
        return Ok(Json(CurrentUser {
            username: "anonymous".to_string(),
        }));
    }
    let Some(Extension(user)) = user else {
        return Err(ApiError::new(ErrorCode::Unauthorized, "authentication required").into());
    };
    Ok(Json(CurrentUser {
        username: user.username,
    }))
}

pub async fn auth_logout(
    State(state): State<AppState>,
    user: Option<Extension<AuthenticatedUser>>,
) -> Result<Json<serde_json::Value>, AppError> {
    if !state.web_auth_enabled() {
        return Ok(Json(serde_json::json!({ "ok": true })));
    }
    let Some(Extension(user)) = user else {
        return Err(ApiError::new(ErrorCode::Unauthorized, "authentication required").into());
    };
    let _ = state.revoke_active_session(&user.jti).await;
    info!(
        component = "server",
        event = "web.logout",
        outcome = "completed",
        username = %user.username,
        jti = %user.jti,
        "web logout completed"
    );
    Ok(Json(serde_json::json!({ "ok": true })))
}

pub async fn app_config(State(state): State<AppState>) -> Json<AppConfigResponse> {
    Json(AppConfigResponse {
        auth: AppAuthConfig {
            session_expires_in: state.jwt_expires().as_secs(),
        },
    })
}

pub async fn list_agents(
    State(state): State<AppState>,
) -> Json<Vec<onekey_files_common::AgentNode>> {
    Json(state.list_agents().await)
}

pub async fn list_agents_v1(
    State(state): State<AppState>,
) -> Json<Vec<onekey_files_common::AgentNode>> {
    Json(state.list_agents().await)
}

pub async fn list_roots(State(state): State<AppState>) -> Json<Vec<ManagedRoot>> {
    Json(state.list_roots().await)
}

pub async fn get_root(
    State(state): State<AppState>,
    Path(root_id): Path<String>,
) -> Result<Json<ManagedRoot>, AppError> {
    let root = state
        .get_root(&root_id)
        .await
        .ok_or_else(|| ApiError::new(ErrorCode::FileNotFound, "root not found"))?;
    Ok(Json(root))
}

pub async fn list_tasks(State(state): State<AppState>) -> Json<TaskListResponse> {
    Json(TaskListResponse {
        tasks: state.list_tasks().await,
    })
}

pub async fn get_task(
    State(state): State<AppState>,
    Path(task_id): Path<String>,
) -> Result<Json<TaskSummary>, AppError> {
    let task = state
        .get_task(&task_id)
        .await
        .ok_or_else(|| ApiError::new(ErrorCode::FileNotFound, "task not found"))?;
    Ok(Json(task))
}

pub async fn copy_virtual_paths(
    State(state): State<AppState>,
    Json(payload): Json<CopyRequest>,
) -> Result<Json<AcceptedTaskResponse>, AppError> {
    let accepted = state.copy_virtual_paths(payload).await?;
    Ok(Json(accepted))
}

pub async fn list_files(
    State(state): State<AppState>,
    Path(agent_id): Path<String>,
    Query(query): Query<PathQuery>,
) -> Result<Json<FileListResponse>, AppError> {
    let started_at = Instant::now();
    info!(
        component = "server",
        event = "api.request",
        outcome = "started",
        kind = %kinds::FILE_LIST_REQUEST,
        agent_id = %agent_id,
        path = %query.path,
        "handling file list request"
    );
    let payload = FileListRequest { path: query.path };
    let response = state
        .send_request_typed(&agent_id, kinds::FILE_LIST_REQUEST, &payload)
        .await;
    log_api_result(
        kinds::FILE_LIST_REQUEST,
        &agent_id,
        Some(&payload.path),
        started_at,
        response.as_ref().err(),
    );
    let response = response?;
    Ok(Json(response))
}

pub async fn search_files(
    State(state): State<AppState>,
    Json(payload): Json<FileSearchApiRequest>,
) -> Result<Json<FileSearchResponse>, AppError> {
    let started_at = Instant::now();
    info!(
        component = "server",
        event = "api.request",
        outcome = "started",
        kind = %kinds::FILE_SEARCH_REQUEST,
        agent_id = %payload.agent_id,
        path = %payload.search.base_path,
        recursive = payload.search.recursive,
        "handling file search request"
    );
    let response = state
        .send_request_typed(
            &payload.agent_id,
            kinds::FILE_SEARCH_REQUEST,
            &payload.search,
        )
        .await;
    log_api_result(
        kinds::FILE_SEARCH_REQUEST,
        &payload.agent_id,
        Some(&payload.search.base_path),
        started_at,
        response.as_ref().err(),
    );
    let response = response?;
    Ok(Json(response))
}

pub async fn stat_file(
    State(state): State<AppState>,
    Path(agent_id): Path<String>,
    Query(query): Query<PathQuery>,
) -> Result<Json<FileStatResponse>, AppError> {
    let started_at = Instant::now();
    info!(
        component = "server",
        event = "api.request",
        outcome = "started",
        kind = %kinds::FILE_STAT_REQUEST,
        agent_id = %agent_id,
        path = %query.path,
        "handling file stat request"
    );
    let payload = FileStatRequest { path: query.path };
    let response = state
        .send_request_typed(&agent_id, kinds::FILE_STAT_REQUEST, &payload)
        .await;
    log_api_result(
        kinds::FILE_STAT_REQUEST,
        &agent_id,
        Some(&payload.path),
        started_at,
        response.as_ref().err(),
    );
    let response = response?;
    Ok(Json(response))
}

pub async fn mkdir(
    State(state): State<AppState>,
    Path(agent_id): Path<String>,
    Json(payload): Json<MkdirRequest>,
) -> Result<Json<FileOperationResponse>, AppError> {
    let started_at = Instant::now();
    info!(
        component = "server",
        event = "api.request",
        outcome = "started",
        kind = %kinds::FILE_MKDIR_REQUEST,
        agent_id = %agent_id,
        path = %payload.path,
        "handling mkdir request"
    );
    let response = state
        .send_request_typed(&agent_id, kinds::FILE_MKDIR_REQUEST, &payload)
        .await;
    log_api_result(
        kinds::FILE_MKDIR_REQUEST,
        &agent_id,
        Some(&payload.path),
        started_at,
        response.as_ref().err(),
    );
    let response = response?;
    Ok(Json(response))
}

pub async fn rename(
    State(state): State<AppState>,
    Path(agent_id): Path<String>,
    Json(payload): Json<RenameRequest>,
) -> Result<Json<FileOperationResponse>, AppError> {
    let started_at = Instant::now();
    info!(
        component = "server",
        event = "api.request",
        outcome = "started",
        kind = %kinds::FILE_RENAME_REQUEST,
        agent_id = %agent_id,
        path = %payload.path,
        "handling rename request"
    );
    let response = state
        .send_request_typed(&agent_id, kinds::FILE_RENAME_REQUEST, &payload)
        .await;
    log_api_result(
        kinds::FILE_RENAME_REQUEST,
        &agent_id,
        Some(&payload.path),
        started_at,
        response.as_ref().err(),
    );
    let response = response?;
    Ok(Json(response))
}

pub async fn move_path(
    State(state): State<AppState>,
    Path(agent_id): Path<String>,
    Json(payload): Json<MoveRequest>,
) -> Result<Json<FileOperationResponse>, AppError> {
    let started_at = Instant::now();
    info!(
        component = "server",
        event = "api.request",
        outcome = "started",
        kind = %kinds::FILE_MOVE_REQUEST,
        agent_id = %agent_id,
        path = %payload.src_path,
        "handling move request"
    );
    let response = state
        .send_request_typed(&agent_id, kinds::FILE_MOVE_REQUEST, &payload)
        .await;
    log_api_result(
        kinds::FILE_MOVE_REQUEST,
        &agent_id,
        Some(&payload.src_path),
        started_at,
        response.as_ref().err(),
    );
    let response = response?;
    Ok(Json(response))
}

pub async fn delete_path(
    State(state): State<AppState>,
    Path(agent_id): Path<String>,
    Json(payload): Json<DeleteRequest>,
) -> Result<Json<FileOperationResponse>, AppError> {
    let started_at = Instant::now();
    info!(
        component = "server",
        event = "api.request",
        outcome = "started",
        kind = %kinds::FILE_DELETE_REQUEST,
        agent_id = %agent_id,
        path = %payload.path,
        "handling delete request"
    );
    let response = state
        .send_request_typed(&agent_id, kinds::FILE_DELETE_REQUEST, &payload)
        .await;
    log_api_result(
        kinds::FILE_DELETE_REQUEST,
        &agent_id,
        Some(&payload.path),
        started_at,
        response.as_ref().err(),
    );
    let response = response?;
    Ok(Json(response))
}

pub async fn hash_file(
    State(state): State<AppState>,
    Path(agent_id): Path<String>,
    Json(mut payload): Json<HashRequest>,
) -> Result<Json<AcceptedTaskResponse>, AppError> {
    let started_at = Instant::now();
    if payload.task_id.is_empty() {
        payload.task_id = Uuid::new_v4().to_string();
    }
    info!(
        component = "server",
        event = "api.request",
        outcome = "started",
        kind = %kinds::FILE_HASH_REQUEST,
        agent_id = %agent_id,
        task_id = %payload.task_id,
        path = %payload.path,
        "handling hash request"
    );
    state
        .seed_task(
            &payload.task_id,
            &agent_id,
            kinds::FILE_HASH_REQUEST,
            Some(payload.path.clone()),
        )
        .await;
    if let Err(error) = state
        .send_request_typed::<_, FileOperationResponse>(
            &agent_id,
            kinds::FILE_HASH_REQUEST,
            &payload,
        )
        .await
    {
        state.fail_task(&payload.task_id, error.clone()).await;
        log_api_result(
            kinds::FILE_HASH_REQUEST,
            &agent_id,
            Some(&payload.path),
            started_at,
            Some(&error),
        );
        return Err(error.into());
    }
    log_api_result(
        kinds::FILE_HASH_REQUEST,
        &agent_id,
        Some(&payload.path),
        started_at,
        None,
    );
    Ok(Json(AcceptedTaskResponse {
        task_id: payload.task_id,
        status: "accepted".to_string(),
    }))
}

pub async fn download_file(
    State(state): State<AppState>,
    Path(agent_id): Path<String>,
    Query(query): Query<PathQuery>,
) -> Result<Response, AppError> {
    stream_file_response(state, agent_id, query.path, true, true).await
}

pub async fn file_content(
    State(state): State<AppState>,
    Path(agent_id): Path<String>,
    Query(query): Query<PathQuery>,
) -> Result<Response, AppError> {
    stream_file_response(state, agent_id, query.path, false, false).await
}

pub async fn download_zip(
    State(state): State<AppState>,
    Path(agent_id): Path<String>,
    Json(body): Json<DownloadZipRequest>,
) -> Result<Response, AppError> {
    stream_zip_response(state, agent_id, body).await
}

async fn stream_file_response(
    state: AppState,
    agent_id: String,
    path: String,
    seed_task: bool,
    attachment: bool,
) -> Result<Response, AppError> {
    let started_at = Instant::now();
    info!(
        component = "server",
        event = "api.request",
        outcome = "started",
        kind = %kinds::TRANSFER_DOWNLOAD_START,
        agent_id = %agent_id,
        path = %path,
        "handling file stream request"
    );
    let task_id = Uuid::new_v4().to_string();
    let transfer_id = Uuid::new_v4().to_string();
    if seed_task {
        state
            .seed_task(
                &task_id,
                &agent_id,
                kinds::TRANSFER_DOWNLOAD_START,
                Some(path.clone()),
            )
            .await;
    }
    let rx = state.register_download_stream(transfer_id.clone()).await;

    let request = DownloadStartRequest {
        task_id: task_id.clone(),
        transfer_id: transfer_id.clone(),
        path,
    };

    let accepted = match state
        .send_request_typed::<_, DownloadAcceptResponse>(
            &agent_id,
            kinds::TRANSFER_DOWNLOAD_START,
            &request,
        )
        .await
    {
        Ok(payload) => payload,
        Err(error) => {
            state.remove_download_stream(&transfer_id).await;
            log_api_result(
                kinds::TRANSFER_DOWNLOAD_START,
                &agent_id,
                Some(&request.path),
                started_at,
                Some(&error),
            );
            return Err(error.into());
        }
    };

    let response = build_download_stream_response(
        rx,
        "application/octet-stream",
        &accepted.file_name,
        Some(accepted.size),
        attachment,
    );
    log_api_result(
        kinds::TRANSFER_DOWNLOAD_START,
        &agent_id,
        Some(&request.path),
        started_at,
        None,
    );
    Ok(response)
}

async fn stream_zip_response(
    state: AppState,
    agent_id: String,
    body: DownloadZipRequest,
) -> Result<Response, AppError> {
    let started_at = Instant::now();
    info!(
        component = "server",
        event = "api.request",
        outcome = "started",
        kind = %kinds::TRANSFER_DOWNLOAD_ZIP_START,
        agent_id = %agent_id,
        path = %body.download_name,
        "handling streaming zip download request"
    );

    let task_id = Uuid::new_v4().to_string();
    let transfer_id = Uuid::new_v4().to_string();
    let rx = state.register_download_stream(transfer_id.clone()).await;
    let request = StreamingZipDownloadStartRequest {
        task_id: task_id.clone(),
        transfer_id: transfer_id.clone(),
        source_paths: body.source_paths,
        download_name: body.download_name,
    };

    let accepted = match state
        .send_request_typed::<_, StreamingZipDownloadAcceptResponse>(
            &agent_id,
            kinds::TRANSFER_DOWNLOAD_ZIP_START,
            &request,
        )
        .await
    {
        Ok(payload) => payload,
        Err(error) => {
            state.remove_download_stream(&transfer_id).await;
            log_api_result(
                kinds::TRANSFER_DOWNLOAD_ZIP_START,
                &agent_id,
                Some(&request.download_name),
                started_at,
                Some(&error),
            );
            return Err(error.into());
        }
    };

    let response = build_download_stream_response(
        rx,
        "application/zip",
        &accepted.file_name,
        accepted.size,
        true,
    );
    log_api_result(
        kinds::TRANSFER_DOWNLOAD_ZIP_START,
        &agent_id,
        Some(&request.download_name),
        started_at,
        None,
    );
    Ok(response)
}

fn build_download_stream_response(
    rx: tokio::sync::mpsc::Receiver<std::result::Result<bytes::Bytes, ApiError>>,
    content_type: &'static str,
    file_name: &str,
    size: Option<u64>,
    attachment: bool,
) -> Response {
    let stream = ReceiverStream::new(rx)
        .map(|item| item.map_err(|error| io::Error::new(io::ErrorKind::Other, error.to_string())));

    let mut response = Body::from_stream(stream).into_response();
    response
        .headers_mut()
        .insert(header::CONTENT_TYPE, HeaderValue::from_static(content_type));
    if let Some(size) = size {
        response.headers_mut().insert(
            header::CONTENT_LENGTH,
            HeaderValue::from_str(&size.to_string())
                .unwrap_or_else(|_| HeaderValue::from_static("0")),
        );
    }
    let disposition = build_content_disposition(file_name, attachment);
    response.headers_mut().insert(
        header::CONTENT_DISPOSITION,
        HeaderValue::from_str(&disposition)
            .unwrap_or_else(|_| HeaderValue::from_static("attachment")),
    );
    response
}

fn build_content_disposition(file_name: &str, attachment: bool) -> String {
    let disposition_type = if attachment { "attachment" } else { "inline" };
    let fallback = ascii_fallback_file_name(file_name);
    let encoded = encode_content_disposition_utf8(file_name);
    format!("{disposition_type}; filename=\"{fallback}\"; filename*=UTF-8''{encoded}")
}

fn ascii_fallback_file_name(file_name: &str) -> String {
    let fallback: String = file_name
        .chars()
        .map(|ch| match ch {
            'a'..='z' | 'A'..='Z' | '0'..='9' | ' ' | '.' | '-' | '_' | '(' | ')' | '[' | ']' => ch,
            _ => '_',
        })
        .collect();
    let fallback = fallback.trim();
    if fallback.is_empty() {
        "download".to_string()
    } else {
        fallback.to_string()
    }
}

fn encode_content_disposition_utf8(file_name: &str) -> String {
    let mut encoded = String::with_capacity(file_name.len());
    for byte in file_name.as_bytes() {
        match byte {
            b'a'..=b'z' | b'A'..=b'Z' | b'0'..=b'9' | b'.' | b'-' | b'_' | b'~' => {
                encoded.push(*byte as char);
            }
            _ => {
                encoded.push('%');
                encoded.push(char::from(b"0123456789ABCDEF"[(byte >> 4) as usize]));
                encoded.push(char::from(b"0123456789ABCDEF"[(byte & 0x0F) as usize]));
            }
        }
    }
    encoded
}

pub async fn upload_file(
    State(state): State<AppState>,
    Path(agent_id): Path<String>,
    Query(query): Query<PathQuery>,
    body: Body,
) -> Result<Json<TaskStatusPayload>, AppError> {
    let started_at = Instant::now();
    info!(
        component = "server",
        event = "api.request",
        outcome = "started",
        kind = %kinds::TRANSFER_UPLOAD_START,
        agent_id = %agent_id,
        path = %query.path,
        "handling upload request"
    );
    let task_id = Uuid::new_v4().to_string();
    let transfer_id = Uuid::new_v4().to_string();
    state
        .seed_task(
            &task_id,
            &agent_id,
            kinds::TRANSFER_UPLOAD_START,
            Some(query.path.clone()),
        )
        .await;

    let start = UploadStartRequest {
        task_id: task_id.clone(),
        transfer_id: transfer_id.clone(),
        path: query.path,
        overwrite: true,
    };
    let accepted: Result<FileOperationResponse, ApiError> = state
        .send_request_typed(&agent_id, kinds::TRANSFER_UPLOAD_START, &start)
        .await;
    if let Err(error) = accepted {
        log_api_result(
            kinds::TRANSFER_UPLOAD_START,
            &agent_id,
            Some(&start.path),
            started_at,
            Some(&error),
        );
        return Err(error.into());
    }

    let mut body_stream = body.into_data_stream();
    let mut seq = 0_u64;
    while let Some(next) = body_stream.next().await {
        let bytes =
            next.map_err(|error| ApiError::new(ErrorCode::InternalError, error.to_string()))?;
        let chunk = TransferChunk {
            transfer_id: transfer_id.clone(),
            seq,
            eof: false,
            data: base64::engine::general_purpose::STANDARD.encode(bytes.as_ref()),
        };
        let envelope = Envelope::new(
            Endpoint::Server,
            Endpoint::Agent,
            kinds::TRANSFER_UPLOAD_CHUNK,
            &chunk,
        );
        state.send_envelope_to_agent(&agent_id, envelope).await?;
        seq += 1;
    }

    let end = UploadEndRequest {
        task_id: task_id.clone(),
        transfer_id,
    };
    let envelope = Envelope::new(
        Endpoint::Server,
        Endpoint::Agent,
        kinds::TRANSFER_UPLOAD_END,
        &end,
    );
    state.send_envelope_to_agent(&agent_id, envelope).await?;
    let status = state
        .wait_for_task(&task_id, state.config().request_timeout * 3)
        .await?;
    log_api_result(
        kinds::TRANSFER_UPLOAD_START,
        &agent_id,
        Some(&start.path),
        started_at,
        None,
    );
    Ok(Json(status))
}

pub async fn zip_path(
    State(state): State<AppState>,
    Path(agent_id): Path<String>,
    Json(mut payload): Json<ZipRequest>,
) -> Result<Json<AcceptedTaskResponse>, AppError> {
    let started_at = Instant::now();
    if payload.task_id.is_empty() {
        payload.task_id = Uuid::new_v4().to_string();
    }
    info!(
        component = "server",
        event = "api.request",
        outcome = "started",
        kind = %kinds::FILE_ZIP_REQUEST,
        agent_id = %agent_id,
        task_id = %payload.task_id,
        path = %payload.target_path,
        "handling zip request"
    );
    state
        .seed_task(
            &payload.task_id,
            &agent_id,
            kinds::FILE_ZIP_REQUEST,
            Some(payload.target_path.clone()),
        )
        .await;
    if let Err(error) = state
        .send_request_typed::<_, FileOperationResponse>(
            &agent_id,
            kinds::FILE_ZIP_REQUEST,
            &payload,
        )
        .await
    {
        state.fail_task(&payload.task_id, error.clone()).await;
        log_api_result(
            kinds::FILE_ZIP_REQUEST,
            &agent_id,
            Some(&payload.target_path),
            started_at,
            Some(&error),
        );
        return Err(error.into());
    }
    log_api_result(
        kinds::FILE_ZIP_REQUEST,
        &agent_id,
        Some(&payload.target_path),
        started_at,
        None,
    );
    Ok(Json(AcceptedTaskResponse {
        task_id: payload.task_id,
        status: "accepted".to_string(),
    }))
}

#[cfg(test)]
mod tests {
    use axum::http::header;
    use tokio::sync::mpsc;

    use super::build_download_stream_response;

    #[test]
    fn download_response_uses_rfc5987_utf8_filename() {
        let (_tx, rx) = mpsc::channel(1);
        let response =
            build_download_stream_response(rx, "application/zip", "录音.zip", None, true);
        let disposition = response
            .headers()
            .get(header::CONTENT_DISPOSITION)
            .expect("content disposition")
            .to_str()
            .expect("header string");
        assert_eq!(
            disposition,
            "attachment; filename=\"__.zip\"; filename*=UTF-8''%E5%BD%95%E9%9F%B3.zip"
        );
    }

    #[test]
    fn download_response_keeps_ascii_filename_stable() {
        let (_tx, rx) = mpsc::channel(1);
        let response = build_download_stream_response(
            rx,
            "application/octet-stream",
            "release notes.txt",
            Some(12),
            false,
        );
        let disposition = response
            .headers()
            .get(header::CONTENT_DISPOSITION)
            .expect("content disposition")
            .to_str()
            .expect("header string");
        assert_eq!(
            disposition,
            "inline; filename=\"release notes.txt\"; filename*=UTF-8''release%20notes.txt"
        );
        let content_length = response
            .headers()
            .get(header::CONTENT_LENGTH)
            .expect("content length")
            .to_str()
            .expect("content length string");
        assert_eq!(content_length, "12");
    }
}

pub async fn unzip_path(
    State(state): State<AppState>,
    Path(agent_id): Path<String>,
    Json(mut payload): Json<UnzipRequest>,
) -> Result<Json<AcceptedTaskResponse>, AppError> {
    let started_at = Instant::now();
    if payload.task_id.is_empty() {
        payload.task_id = Uuid::new_v4().to_string();
    }
    info!(
        component = "server",
        event = "api.request",
        outcome = "started",
        kind = %kinds::FILE_UNZIP_REQUEST,
        agent_id = %agent_id,
        task_id = %payload.task_id,
        path = %payload.target_dir,
        "handling unzip request"
    );
    state
        .seed_task(
            &payload.task_id,
            &agent_id,
            kinds::FILE_UNZIP_REQUEST,
            Some(payload.target_dir.clone()),
        )
        .await;
    if let Err(error) = state
        .send_request_typed::<_, FileOperationResponse>(
            &agent_id,
            kinds::FILE_UNZIP_REQUEST,
            &payload,
        )
        .await
    {
        state.fail_task(&payload.task_id, error.clone()).await;
        log_api_result(
            kinds::FILE_UNZIP_REQUEST,
            &agent_id,
            Some(&payload.target_dir),
            started_at,
            Some(&error),
        );
        return Err(error.into());
    }
    log_api_result(
        kinds::FILE_UNZIP_REQUEST,
        &agent_id,
        Some(&payload.target_dir),
        started_at,
        None,
    );
    Ok(Json(AcceptedTaskResponse {
        task_id: payload.task_id,
        status: "accepted".to_string(),
    }))
}

pub async fn agent_ws(ws: WebSocketUpgrade, State(state): State<AppState>) -> impl IntoResponse {
    ws.on_upgrade(move |socket| handle_agent_socket(state, socket))
}

pub async fn client_event_ws(
    ws: WebSocketUpgrade,
    State(state): State<AppState>,
) -> impl IntoResponse {
    ws.on_upgrade(move |socket| handle_client_socket(state, socket))
}

async fn handle_agent_socket(state: AppState, socket: WebSocket) {
    info!(
        component = "server",
        event = "agent_ws",
        outcome = "connected",
        "agent websocket connected"
    );
    let (mut sender, mut receiver) = socket.split();
    let (outbound_tx, mut outbound_rx) = tokio::sync::mpsc::unbounded_channel::<Envelope>();
    let writer = tokio::spawn(async move {
        while let Some(envelope) = outbound_rx.recv().await {
            match serde_json::to_string(&envelope) {
                Ok(message) => {
                    if sender.send(Message::Text(message.into())).await.is_err() {
                        break;
                    }
                }
                Err(_) => break,
            }
        }
    });

    let mut connected_agent_id: Option<String> = None;
    while let Some(next) = receiver.next().await {
        match next {
            Ok(Message::Text(text)) => {
                if let Ok(envelope) = serde_json::from_str::<Envelope>(&text) {
                    if let Ok(agent_id) = state
                        .handle_agent_envelope(envelope, outbound_tx.clone())
                        .await
                    {
                        if agent_id.is_some() {
                            connected_agent_id = agent_id;
                        }
                    }
                }
            }
            Ok(Message::Close(_)) => break,
            Ok(_) => {}
            Err(_) => break,
        }
    }

    writer.abort();
    if let Some(agent_id) = connected_agent_id {
        state.unregister_agent(&agent_id).await;
        info!(
            component = "server",
            event = "agent_ws",
            outcome = "disconnected",
            agent_id = %agent_id,
            "agent websocket disconnected"
        );
    } else {
        info!(
            component = "server",
            event = "agent_ws",
            outcome = "disconnected",
            "agent websocket disconnected before register"
        );
    }
}

async fn handle_client_socket(state: AppState, socket: WebSocket) {
    info!(
        component = "server",
        event = "events_ws",
        outcome = "connected",
        "events websocket connected"
    );
    let (mut sender, mut receiver) = socket.split();
    let mut events = state.subscribe_events();
    if state.web_auth_enabled() {
        let auth_frame =
            tokio::time::timeout(std::time::Duration::from_secs(5), receiver.next()).await;
        let Some(Ok(Message::Text(text))) = auth_frame.ok().flatten() else {
            warn!(
                component = "server",
                event = "events_ws",
                outcome = "rejected",
                error_code = ?ErrorCode::Unauthorized,
                "events websocket missing auth frame"
            );
            let _ = sender.send(Message::Close(None)).await;
            return;
        };
        let Ok(auth_message) = serde_json::from_str::<EventAuthMessage>(&text) else {
            warn!(
                component = "server",
                event = "events_ws",
                outcome = "rejected",
                error_code = ?ErrorCode::InvalidRequest,
                "events websocket auth frame is invalid"
            );
            let _ = sender.send(Message::Close(None)).await;
            return;
        };
        if auth_message.message_type != "auth" {
            warn!(
                component = "server",
                event = "events_ws",
                outcome = "rejected",
                error_code = ?ErrorCode::Unauthorized,
                "events websocket auth frame type mismatch"
            );
            let _ = sender.send(Message::Close(None)).await;
            return;
        }
        if auth::authenticate_bearer_token(&state, &auth_message.token)
            .await
            .is_err()
        {
            warn!(
                component = "server",
                event = "events_ws",
                outcome = "rejected",
                error_code = ?ErrorCode::InvalidToken,
                "events websocket jwt rejected"
            );
            let _ = sender.send(Message::Close(None)).await;
            return;
        }
        info!(
            component = "server",
            event = "events_ws",
            outcome = "authenticated",
            "events websocket authenticated"
        );
    }

    let reader = tokio::spawn(async move {
        while let Some(message) = receiver.next().await {
            match message {
                Ok(Message::Close(_)) | Err(_) => break,
                _ => {}
            }
        }
    });

    while let Ok(event) = events.recv().await {
        if let Ok(text) = serde_json::to_string(&event) {
            if sender.send(Message::Text(text.into())).await.is_err() {
                break;
            }
        }
    }

    reader.abort();
    info!(
        component = "server",
        event = "events_ws",
        outcome = "disconnected",
        "events websocket disconnected"
    );
}

fn log_api_result(
    kind: &str,
    agent_id: &str,
    path: Option<&str>,
    started_at: Instant,
    error: Option<&ApiError>,
) {
    match error {
        Some(error) => warn!(
            component = "server",
            event = "api.request",
            outcome = "failed",
            kind = %kind,
            agent_id = %agent_id,
            path,
            error_code = ?error.code,
            error = %error,
            duration_ms = started_at.elapsed().as_millis() as u64,
            "api request failed"
        ),
        None => info!(
            component = "server",
            event = "api.request",
            outcome = "completed",
            kind = %kind,
            agent_id = %agent_id,
            path,
            duration_ms = started_at.elapsed().as_millis() as u64,
            "api request completed"
        ),
    }
}
