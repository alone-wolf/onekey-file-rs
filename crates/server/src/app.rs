use std::{io, net::SocketAddr};

use axum::{
    Router, middleware,
    routing::{get, post},
};
use tokio::{net::TcpListener, sync::watch};

use crate::{auth_middleware, config::ServerConfig, handlers, state::AppState, web_ui};

pub fn router(state: AppState) -> Router {
    let protected = Router::new()
        .route("/api/app/config", get(handlers::app_config))
        .route("/api/auth/me", get(handlers::auth_me))
        .route("/api/auth/logout", post(handlers::auth_logout))
        .route("/api/agents", get(handlers::list_agents))
        .route("/api/v1/agents", get(handlers::list_agents_v1))
        .route("/api/v1/roots", get(handlers::list_roots))
        .route("/api/v1/roots/{root_id}", get(handlers::get_root))
        .route("/api/tasks", get(handlers::list_tasks))
        .route("/api/tasks/{task_id}", get(handlers::get_task))
        .route("/api/v1/fs/copy", post(handlers::copy_virtual_paths))
        .route("/api/files/search", post(handlers::search_files))
        .route("/api/agents/{agent_id}/files", get(handlers::list_files))
        .route("/api/agents/{agent_id}/file/stat", get(handlers::stat_file))
        .route(
            "/api/agents/{agent_id}/file/content",
            get(handlers::file_content),
        )
        .route("/api/agents/{agent_id}/file/mkdir", post(handlers::mkdir))
        .route("/api/agents/{agent_id}/file/rename", post(handlers::rename))
        .route(
            "/api/agents/{agent_id}/file/move",
            post(handlers::move_path),
        )
        .route(
            "/api/agents/{agent_id}/file/delete",
            post(handlers::delete_path),
        )
        .route(
            "/api/agents/{agent_id}/file/hash",
            post(handlers::hash_file),
        )
        .route(
            "/api/agents/{agent_id}/file/download",
            get(handlers::download_file),
        )
        .route(
            "/api/agents/{agent_id}/file/download-zip",
            post(handlers::download_zip),
        )
        .route(
            "/api/agents/{agent_id}/file/upload",
            post(handlers::upload_file),
        )
        .route("/api/agents/{agent_id}/file/zip", post(handlers::zip_path))
        .route(
            "/api/agents/{agent_id}/file/unzip",
            post(handlers::unzip_path),
        )
        .route_layer(middleware::from_fn_with_state(
            state.clone(),
            auth_middleware::require_jwt,
        ));

    Router::new()
        .route("/healthz", get(handlers::healthz))
        .route("/api/auth/login", post(handlers::auth_login))
        .route("/ws/agent", get(handlers::agent_ws))
        .route("/api/ws/events", get(handlers::client_event_ws))
        .merge(protected)
        .merge(web_ui::router())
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
