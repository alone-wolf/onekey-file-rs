use std::{env, path::PathBuf, time::Duration};

use crate::path_guard::normalize_path_lossy;

#[derive(Debug, Clone)]
pub struct AgentConfig {
    pub server_url: String,
    pub agent_id: String,
    pub agent_token: Option<String>,
    pub display_name: String,
    pub hostname: String,
    pub os: String,
    pub arch: String,
    pub version: String,
    pub root_dirs: Vec<PathBuf>,
    pub heartbeat_interval: Duration,
    pub reconnect_backoff: Duration,
}

impl AgentConfig {
    pub fn from_env() -> Self {
        let cwd = std::env::current_dir().unwrap_or_else(|_| PathBuf::from("."));
        let root_dirs = env::var("ONEKEY_AGENT_ROOT_DIRS")
            .ok()
            .map(|value| {
                value
                    .split(',')
                    .filter(|item| !item.trim().is_empty())
                    .map(|item| normalize_path_lossy(PathBuf::from(item.trim())))
                    .collect::<Vec<_>>()
            })
            .filter(|dirs| !dirs.is_empty())
            .unwrap_or_else(|| vec![normalize_path_lossy(cwd)]);

        Self {
            server_url: env::var("ONEKEY_AGENT_SERVER_URL")
                .unwrap_or_else(|_| "ws://127.0.0.1:8080/ws/agent".to_string()),
            agent_id: env::var("ONEKEY_AGENT_ID").unwrap_or_else(|_| "agent-dev-001".to_string()),
            agent_token: env::var("ONEKEY_AGENT_TOKEN")
                .ok()
                .filter(|value| !value.trim().is_empty()),
            display_name: env::var("ONEKEY_AGENT_DISPLAY_NAME")
                .unwrap_or_else(|_| "Local Agent".to_string()),
            hostname: env::var("ONEKEY_AGENT_HOSTNAME")
                .unwrap_or_else(|_| env::consts::OS.to_string()),
            os: env::consts::OS.to_string(),
            arch: env::consts::ARCH.to_string(),
            version: env!("CARGO_PKG_VERSION").to_string(),
            root_dirs,
            heartbeat_interval: Duration::from_secs(
                env::var("ONEKEY_AGENT_HEARTBEAT_SECS")
                    .ok()
                    .and_then(|value| value.parse().ok())
                    .unwrap_or(3),
            ),
            reconnect_backoff: Duration::from_secs(
                env::var("ONEKEY_AGENT_RECONNECT_SECS")
                    .ok()
                    .and_then(|value| value.parse().ok())
                    .unwrap_or(2),
            ),
        }
    }

    pub fn root_dir_strings(&self) -> Vec<String> {
        self.root_dirs
            .iter()
            .map(|path| path.to_string_lossy().to_string())
            .collect()
    }
}
