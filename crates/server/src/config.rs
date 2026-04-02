use std::{
    collections::HashMap, env, net::SocketAddr, path::PathBuf, str::FromStr, time::Duration,
};

#[derive(Debug, Clone)]
pub struct ServerConfig {
    pub listen_addr: SocketAddr,
    pub request_timeout: Duration,
    pub heartbeat_timeout: Duration,
    pub max_transfer_concurrency: usize,
    pub task_history_path: Option<PathBuf>,
    pub auth: AuthConfig,
}

#[derive(Debug, Clone)]
pub struct AuthConfig {
    pub web: Option<WebAuthConfig>,
    pub jwt_expires: Duration,
    pub agent_tokens: HashMap<String, String>,
}

#[derive(Debug, Clone)]
pub struct WebAuthConfig {
    pub username: String,
    pub password: String,
}

#[derive(Debug, Clone, thiserror::Error, PartialEq, Eq)]
pub enum ConfigError {
    #[error("invalid server listen addr: {0}")]
    InvalidListenAddr(String),
    #[error("invalid auth config: {0}")]
    InvalidAuthConfig(String),
}

impl Default for ServerConfig {
    fn default() -> Self {
        Self {
            listen_addr: SocketAddr::from_str("127.0.0.1:8080").expect("valid listen addr"),
            request_timeout: Duration::from_secs(10),
            heartbeat_timeout: Duration::from_secs(10),
            max_transfer_concurrency: 4,
            task_history_path: None,
            auth: AuthConfig {
                web: None,
                jwt_expires: Duration::from_secs(3600),
                agent_tokens: HashMap::new(),
            },
        }
    }
}

impl AuthConfig {
    pub fn web_auth_enabled(&self) -> bool {
        self.web.is_some()
    }

    pub fn agent_auth_enabled(&self) -> bool {
        !self.agent_tokens.is_empty()
    }
}

impl ServerConfig {
    pub fn from_env() -> Result<Self, ConfigError> {
        let mut config = Self::default();

        if let Ok(value) = env::var("ONEKEY_SERVER_LISTEN") {
            config.listen_addr =
                SocketAddr::from_str(&value).map_err(|_| ConfigError::InvalidListenAddr(value))?;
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

        if let Some(path) = parse_task_history_path_env(env::var("ONEKEY_TASK_HISTORY_PATH").ok()) {
            config.task_history_path = Some(path);
        }

        config.auth = AuthConfig::from_env()?;
        Ok(config)
    }
}

pub fn parse_task_history_path_env(raw: Option<String>) -> Option<PathBuf> {
    raw.map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
        .map(PathBuf::from)
}

impl AuthConfig {
    fn from_env() -> Result<Self, ConfigError> {
        let username = env::var("ONEKEY_WEB_USERNAME").ok();
        let password = env::var("ONEKEY_WEB_PASSWORD").ok();
        let web = match (username, password) {
            (Some(username), Some(password)) => Some(WebAuthConfig { username, password }),
            (None, None) => None,
            (Some(_), None) | (None, Some(_)) => {
                return Err(ConfigError::InvalidAuthConfig(
                    "ONEKEY_WEB_USERNAME and ONEKEY_WEB_PASSWORD must be configured together"
                        .to_string(),
                ));
            }
        };

        let jwt_expires = env::var("ONEKEY_JWT_EXPIRES_SECS")
            .ok()
            .and_then(|value| value.parse::<u64>().ok())
            .map(Duration::from_secs)
            .unwrap_or_else(|| Duration::from_secs(3600));

        let agent_tokens = parse_agent_tokens_map(env::var("ONEKEY_AGENT_TOKENS_MAP").ok())?;

        Ok(Self {
            web,
            jwt_expires,
            agent_tokens,
        })
    }
}

pub fn parse_agent_tokens_map(raw: Option<String>) -> Result<HashMap<String, String>, ConfigError> {
    let mut result = HashMap::new();
    let Some(raw) = raw else {
        return Ok(result);
    };

    for item in raw.split(';') {
        let item = item.trim();
        if item.is_empty() {
            continue;
        }
        let Some((agent_id_raw, token_raw)) = item.split_once(':') else {
            return Err(ConfigError::InvalidAuthConfig(format!(
                "invalid ONEKEY_AGENT_TOKENS_MAP entry `{item}`: missing `:`"
            )));
        };
        let agent_id = agent_id_raw.trim();
        let token = token_raw.trim();
        if agent_id.is_empty() {
            return Err(ConfigError::InvalidAuthConfig(
                "invalid ONEKEY_AGENT_TOKENS_MAP entry: agent_id cannot be empty".to_string(),
            ));
        }
        if token.is_empty() {
            return Err(ConfigError::InvalidAuthConfig(format!(
                "invalid ONEKEY_AGENT_TOKENS_MAP entry `{agent_id}`: token cannot be empty"
            )));
        }
        if result
            .insert(agent_id.to_string(), token.to_string())
            .is_some()
        {
            return Err(ConfigError::InvalidAuthConfig(format!(
                "duplicate agent_id `{agent_id}` in ONEKEY_AGENT_TOKENS_MAP"
            )));
        }
    }

    Ok(result)
}

#[cfg(test)]
mod tests {
    use std::path::PathBuf;

    use super::{parse_agent_tokens_map, parse_task_history_path_env};

    #[test]
    fn parses_agent_token_map() {
        let map =
            parse_agent_tokens_map(Some("agent-a:token-a;agent-b:token-b".to_string())).unwrap();
        assert_eq!(map.get("agent-a").unwrap(), "token-a");
        assert_eq!(map.get("agent-b").unwrap(), "token-b");
    }

    #[test]
    fn rejects_duplicate_agent_ids() {
        let error = parse_agent_tokens_map(Some("agent-a:token-a;agent-a:token-b".to_string()))
            .unwrap_err();
        assert!(error.to_string().contains("duplicate agent_id"));
    }

    #[test]
    fn rejects_missing_separator() {
        let error = parse_agent_tokens_map(Some("agent-a-token-a".to_string())).unwrap_err();
        assert!(error.to_string().contains("missing `:`"));
    }

    #[test]
    fn rejects_empty_agent_id() {
        let error = parse_agent_tokens_map(Some(":token-a".to_string())).unwrap_err();
        assert!(error.to_string().contains("agent_id cannot be empty"));
    }

    #[test]
    fn rejects_empty_token() {
        let error = parse_agent_tokens_map(Some("agent-a:".to_string())).unwrap_err();
        assert!(error.to_string().contains("token cannot be empty"));
    }

    #[test]
    fn parses_task_history_path_when_non_empty() {
        let path = parse_task_history_path_env(Some(" /tmp/tasks.jsonl ".to_string()));
        assert_eq!(path, Some(PathBuf::from("/tmp/tasks.jsonl")));
    }

    #[test]
    fn ignores_empty_task_history_path() {
        assert_eq!(parse_task_history_path_env(Some("   ".to_string())), None);
        assert_eq!(parse_task_history_path_env(None), None);
    }
}
