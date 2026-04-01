use tokio::sync::watch;
use tracing::info;

#[tokio::main]
async fn main() -> std::io::Result<()> {
    let log_format = onekey_files_common::logging::init_tracing()?;
    info!(
        component = "server",
        event = "server.startup",
        outcome = "started",
        log_format = ?log_format,
        "server process starting"
    );

    let config = onekey_files_server::config::ServerConfig::from_env().map_err(|error| {
        std::io::Error::new(std::io::ErrorKind::InvalidInput, error.to_string())
    })?;
    let (_tx, rx) = watch::channel(false);
    onekey_files_server::app::run(config, rx).await
}
