use tokio::sync::watch;
use tracing_subscriber::EnvFilter;

#[tokio::main]
async fn main() -> onekey_files_common::Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter(EnvFilter::from_default_env())
        .with_target(false)
        .init();

    let config = onekey_files_agent::config::AgentConfig::from_env();
    let runtime = onekey_files_agent::runtime::AgentRuntime::new(config);
    let (_tx, rx) = watch::channel(false);
    runtime.run_until_shutdown(rx).await
}
