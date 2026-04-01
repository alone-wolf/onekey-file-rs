use tokio::sync::watch;
use tracing::info;

#[tokio::main]
async fn main() -> onekey_files_common::Result<()> {
    let log_format = onekey_files_common::logging::init_tracing().map_err(|error| {
        onekey_files_common::ApiError::new(
            onekey_files_common::ErrorCode::InternalError,
            error.to_string(),
        )
    })?;
    info!(
        component = "agent",
        event = "agent.startup",
        outcome = "started",
        log_format = ?log_format,
        "agent process starting"
    );

    let config = onekey_files_agent::config::AgentConfig::from_env();
    let runtime = onekey_files_agent::runtime::AgentRuntime::new(config);
    let (_tx, rx) = watch::channel(false);
    runtime.run_until_shutdown(rx).await
}
