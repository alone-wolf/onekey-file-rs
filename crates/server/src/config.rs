use std::{env, net::SocketAddr, str::FromStr, time::Duration};

#[derive(Debug, Clone)]
pub struct ServerConfig {
    pub listen_addr: SocketAddr,
    pub request_timeout: Duration,
    pub heartbeat_timeout: Duration,
    pub max_transfer_concurrency: usize,
}

impl Default for ServerConfig {
    fn default() -> Self {
        Self {
            listen_addr: SocketAddr::from_str("127.0.0.1:8080").expect("valid listen addr"),
            request_timeout: Duration::from_secs(10),
            heartbeat_timeout: Duration::from_secs(10),
            max_transfer_concurrency: 4,
        }
    }
}

impl ServerConfig {
    pub fn from_env() -> Self {
        let mut config = Self::default();

        if let Ok(value) = env::var("ONEKEY_SERVER_LISTEN") {
            if let Ok(parsed) = SocketAddr::from_str(&value) {
                config.listen_addr = parsed;
            }
        }

        if let Ok(value) = env::var("ONEKEY_REQUEST_TIMEOUT_SECS") {
            if let Ok(parsed) = value.parse::<u64>() {
                config.request_timeout = Duration::from_secs(parsed);
            }
        }

        if let Ok(value) = env::var("ONEKEY_HEARTBEAT_TIMEOUT_SECS") {
            if let Ok(parsed) = value.parse::<u64>() {
                config.heartbeat_timeout = Duration::from_secs(parsed);
            }
        }

        if let Ok(value) = env::var("ONEKEY_MAX_TRANSFER_CONCURRENCY") {
            if let Ok(parsed) = value.parse::<usize>() {
                config.max_transfer_concurrency = parsed.max(1);
            }
        }

        config
    }
}
