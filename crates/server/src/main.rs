use tokio::sync::watch;
use tracing_subscriber::EnvFilter;

#[tokio::main]
async fn main() -> std::io::Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter(EnvFilter::from_default_env())
        .with_target(false)
        .init();

    let config = onekey_files_server::config::ServerConfig::from_env();
    let (_tx, rx) = watch::channel(false);
    onekey_files_server::app::run(config, rx).await
}
