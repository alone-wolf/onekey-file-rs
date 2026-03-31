use std::{io, net::SocketAddr};

use axum::{
    routing::{get, post},
    Router,
};
use tokio::{net::TcpListener, sync::watch};

use crate::{
    config::ServerConfig,
    handlers,
    state::AppState,
};

pub fn router(state: AppState) -> Router {
    Router::new()
        .route("/", get(handlers::index))
        .route("/app.js", get(handlers::app_js))
        .route("/style.css", get(handlers::style_css))
        .route("/healthz", get(handlers::healthz))
        .route("/ws/agent", get(handlers::agent_ws))
        .route("/api/ws/events", get(handlers::client_event_ws))
        .route("/api/agents", get(handlers::list_agents))
        .route("/api/tasks", get(handlers::list_tasks))
        .route("/api/tasks/{task_id}", get(handlers::get_task))
        .route("/api/agents/{agent_id}/files", get(handlers::list_files))
        .route("/api/agents/{agent_id}/file/stat", get(handlers::stat_file))
        .route("/api/agents/{agent_id}/file/content", get(handlers::file_content))
        .route("/api/agents/{agent_id}/file/mkdir", post(handlers::mkdir))
        .route("/api/agents/{agent_id}/file/rename", post(handlers::rename))
        .route("/api/agents/{agent_id}/file/move", post(handlers::move_path))
        .route("/api/agents/{agent_id}/file/delete", post(handlers::delete_path))
        .route("/api/agents/{agent_id}/file/download", get(handlers::download_file))
        .route("/api/agents/{agent_id}/file/upload", post(handlers::upload_file))
        .route("/api/agents/{agent_id}/file/zip", post(handlers::zip_path))
        .route("/api/agents/{agent_id}/file/unzip", post(handlers::unzip_path))
        .with_state(state)
}

pub async fn serve(
    listener: TcpListener,
    state: AppState,
    mut shutdown: watch::Receiver<bool>,
) -> io::Result<()> {
    let monitor_state = state.clone();
    let mut monitor_shutdown = shutdown.clone();
    let monitor = tokio::spawn(async move {
        let mut interval = tokio::time::interval(std::time::Duration::from_secs(1));
        loop {
            tokio::select! {
                _ = interval.tick() => {
                    monitor_state.expire_stale_agents().await;
                }
                _ = monitor_shutdown.changed() => {
                    break;
                }
            }
        }
    });

    let app = router(state);
    let result = axum::serve(listener, app)
        .with_graceful_shutdown(async move {
            let _ = shutdown.changed().await;
        })
        .await;

    monitor.abort();
    result
}

pub async fn run(config: ServerConfig, shutdown: watch::Receiver<bool>) -> io::Result<()> {
    let listener = TcpListener::bind(config.listen_addr).await?;
    let state = AppState::new(config);
    serve(listener, state, shutdown).await
}

pub async fn bound_listener(addr: SocketAddr) -> io::Result<TcpListener> {
    TcpListener::bind(addr).await
}
