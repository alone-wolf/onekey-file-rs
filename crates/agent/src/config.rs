use std::{
    env,
    path::{Path, PathBuf},
    time::Duration,
};

use serde::Deserialize;

use crate::path_guard::normalize_path_lossy;

const DEFAULT_SERVER_URL: &str = "ws://127.0.0.1:8080/ws/agent";
const DEFAULT_AGENT_ID: &str = "agent-dev-001";
const DEFAULT_DISPLAY_NAME: &str = "Local Agent";
const DEFAULT_HEARTBEAT_SECS: u64 = 3;
const DEFAULT_RECONNECT_SECS: u64 = 2;
const DEFAULT_CONFIG_FILE_NAME: &str = "onekey-agent.yaml";
const ENV_AGENT_CONFIG_PATH: &str = "ONEKEY_AGENT_CONFIG_PATH";
const ENV_SERVER_URL: &str = "ONEKEY_AGENT_SERVER_URL";
const ENV_AGENT_ID: &str = "ONEKEY_AGENT_ID";
const ENV_AGENT_TOKEN: &str = "ONEKEY_AGENT_TOKEN";
const ENV_DISPLAY_NAME: &str = "ONEKEY_AGENT_DISPLAY_NAME";
const ENV_HOSTNAME: &str = "ONEKEY_AGENT_HOSTNAME";
const ENV_ROOT_DIRS: &str = "ONEKEY_AGENT_ROOT_DIRS";
const ENV_HEARTBEAT_SECS: &str = "ONEKEY_AGENT_HEARTBEAT_SECS";
const ENV_RECONNECT_SECS: &str = "ONEKEY_AGENT_RECONNECT_SECS";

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

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub struct AgentFileConfig {
    pub server_url: Option<String>,
    pub agent_id: Option<String>,
    pub agent_token: Option<String>,
    pub display_name: Option<String>,
    pub hostname: Option<String>,
    pub root_dirs: Option<Vec<PathBuf>>,
    pub heartbeat_secs: Option<u64>,
    pub reconnect_secs: Option<u64>,
}

#[derive(Debug, Clone, thiserror::Error, PartialEq, Eq)]
pub enum AgentConfigError {
    #[error("agent config file not found: {0}")]
    ConfigPathNotFound(PathBuf),
    #[error("failed to read agent config file `{path}`: {message}")]
    ConfigReadFailed { path: PathBuf, message: String },
    #[error("failed to parse agent config file `{path}`: {message}")]
    ConfigParseFailed { path: PathBuf, message: String },
    #[error("invalid env {key}=`{value}`: {message}")]
    InvalidEnv {
        key: &'static str,
        value: String,
        message: String,
    },
    #[error("invalid agent config field `{field}`: {message}")]
    InvalidField {
        field: &'static str,
        message: String,
    },
}

impl AgentFileConfig {
    pub fn load_from_path(path: &Path) -> Result<Self, AgentConfigError> {
        let raw =
            std::fs::read_to_string(path).map_err(|error| AgentConfigError::ConfigReadFailed {
                path: path.to_path_buf(),
                message: error.to_string(),
            })?;
        serde_yaml::from_str(&raw).map_err(|error| AgentConfigError::ConfigParseFailed {
            path: path.to_path_buf(),
            message: error.to_string(),
        })
    }
}

impl AgentConfig {
    pub fn load() -> Result<Self, AgentConfigError> {
        let mut config = Self::defaults();

        if let Some(path) = discover_config_path()? {
            let file_config = AgentFileConfig::load_from_path(&path)?;
            config.apply_file_config(file_config);
        }

        config.apply_env_overrides()?;
        config.validate()?;
        Ok(config)
    }

    fn defaults() -> Self {
        let cwd = std::env::current_dir().unwrap_or_else(|_| PathBuf::from("."));

        Self {
            server_url: DEFAULT_SERVER_URL.to_string(),
            agent_id: DEFAULT_AGENT_ID.to_string(),
            agent_token: None,
            display_name: DEFAULT_DISPLAY_NAME.to_string(),
            hostname: env::consts::OS.to_string(),
            os: env::consts::OS.to_string(),
            arch: env::consts::ARCH.to_string(),
            version: env!("CARGO_PKG_VERSION").to_string(),
            root_dirs: vec![normalize_path_lossy(cwd)],
            heartbeat_interval: Duration::from_secs(DEFAULT_HEARTBEAT_SECS),
            reconnect_backoff: Duration::from_secs(DEFAULT_RECONNECT_SECS),
        }
    }

    fn apply_file_config(&mut self, file_config: AgentFileConfig) {
        if let Some(value) = file_config.server_url {
            self.server_url = value.trim().to_string();
        }
        if let Some(value) = file_config.agent_id {
            self.agent_id = value.trim().to_string();
        }
        if let Some(value) = file_config.agent_token {
            self.agent_token = nonempty_trimmed(value);
        }
        if let Some(value) = file_config.display_name {
            self.display_name = value.trim().to_string();
        }
        if let Some(value) = file_config.hostname {
            self.hostname = value.trim().to_string();
        }
        if let Some(value) = file_config.root_dirs {
            self.root_dirs = normalize_root_dirs(value);
        }
        if let Some(value) = file_config.heartbeat_secs {
            self.heartbeat_interval = Duration::from_secs(value);
        }
        if let Some(value) = file_config.reconnect_secs {
            self.reconnect_backoff = Duration::from_secs(value);
        }
    }

    fn apply_env_overrides(&mut self) -> Result<(), AgentConfigError> {
        if let Some(value) = read_nonempty_env(ENV_SERVER_URL)? {
            self.server_url = value;
        }
        if let Some(value) = read_nonempty_env(ENV_AGENT_ID)? {
            self.agent_id = value;
        }
        if let Some(value) = read_nonempty_env(ENV_DISPLAY_NAME)? {
            self.display_name = value;
        }
        if let Some(value) = read_nonempty_env(ENV_HOSTNAME)? {
            self.hostname = value;
        }
        if let Some(value) = read_optional_token_env()? {
            self.agent_token = Some(value);
        }
        if let Some(value) = read_env_root_dirs()? {
            self.root_dirs = value;
        }
        if let Some(value) = read_positive_duration_env(ENV_HEARTBEAT_SECS)? {
            self.heartbeat_interval = value;
        }
        if let Some(value) = read_positive_duration_env(ENV_RECONNECT_SECS)? {
            self.reconnect_backoff = value;
        }

        Ok(())
    }

    fn validate(&mut self) -> Result<(), AgentConfigError> {
        self.server_url = self.server_url.trim().to_string();
        self.agent_id = self.agent_id.trim().to_string();
        self.display_name = self.display_name.trim().to_string();
        self.hostname = self.hostname.trim().to_string();
        self.root_dirs = normalize_root_dirs(std::mem::take(&mut self.root_dirs));

        if self.server_url.is_empty() {
            return Err(AgentConfigError::InvalidField {
                field: "server_url",
                message: "cannot be empty".to_string(),
            });
        }
        self.server_url
            .parse::<tokio_tungstenite::tungstenite::http::Uri>()
            .map_err(|error| AgentConfigError::InvalidField {
                field: "server_url",
                message: format!("must be a valid URI: {error}"),
            })?;

        if self.agent_id.is_empty() {
            return Err(AgentConfigError::InvalidField {
                field: "agent_id",
                message: "cannot be empty".to_string(),
            });
        }
        if self.display_name.is_empty() {
            return Err(AgentConfigError::InvalidField {
                field: "display_name",
                message: "cannot be empty".to_string(),
            });
        }
        if self.hostname.is_empty() {
            return Err(AgentConfigError::InvalidField {
                field: "hostname",
                message: "cannot be empty".to_string(),
            });
        }
        if self.root_dirs.is_empty() {
            return Err(AgentConfigError::InvalidField {
                field: "root_dirs",
                message: "cannot be empty".to_string(),
            });
        }
        if self.heartbeat_interval.as_secs() == 0 {
            return Err(AgentConfigError::InvalidField {
                field: "heartbeat_secs",
                message: "must be greater than 0".to_string(),
            });
        }
        if self.reconnect_backoff.as_secs() == 0 {
            return Err(AgentConfigError::InvalidField {
                field: "reconnect_secs",
                message: "must be greater than 0".to_string(),
            });
        }

        Ok(())
    }

    pub fn root_dir_strings(&self) -> Vec<String> {
        self.root_dirs
            .iter()
            .map(|path| path.to_string_lossy().to_string())
            .collect()
    }
}

fn discover_config_path() -> Result<Option<PathBuf>, AgentConfigError> {
    if let Ok(raw) = env::var(ENV_AGENT_CONFIG_PATH) {
        let trimmed = raw.trim();
        if trimmed.is_empty() {
            return Ok(None);
        }
        let path = PathBuf::from(trimmed);
        if !path.exists() {
            return Err(AgentConfigError::ConfigPathNotFound(path));
        }
        return Ok(Some(path));
    }

    let default_path = std::env::current_dir()
        .unwrap_or_else(|_| PathBuf::from("."))
        .join(DEFAULT_CONFIG_FILE_NAME);
    if default_path.is_file() {
        Ok(Some(default_path))
    } else {
        Ok(None)
    }
}

fn read_nonempty_env(key: &'static str) -> Result<Option<String>, AgentConfigError> {
    match env::var(key) {
        Ok(value) => {
            let trimmed = value.trim().to_string();
            if trimmed.is_empty() {
                Ok(None)
            } else {
                Ok(Some(trimmed))
            }
        }
        Err(env::VarError::NotPresent) => Ok(None),
        Err(error) => Err(AgentConfigError::InvalidEnv {
            key,
            value: String::new(),
            message: error.to_string(),
        }),
    }
}

fn read_optional_token_env() -> Result<Option<String>, AgentConfigError> {
    match env::var(ENV_AGENT_TOKEN) {
        Ok(value) => Ok(nonempty_trimmed(value)),
        Err(env::VarError::NotPresent) => Ok(None),
        Err(error) => Err(AgentConfigError::InvalidEnv {
            key: ENV_AGENT_TOKEN,
            value: String::new(),
            message: error.to_string(),
        }),
    }
}

fn read_env_root_dirs() -> Result<Option<Vec<PathBuf>>, AgentConfigError> {
    let raw = match env::var(ENV_ROOT_DIRS) {
        Ok(value) => value,
        Err(env::VarError::NotPresent) => return Ok(None),
        Err(error) => {
            return Err(AgentConfigError::InvalidEnv {
                key: ENV_ROOT_DIRS,
                value: String::new(),
                message: error.to_string(),
            });
        }
    };

    let dirs = raw
        .split(',')
        .filter_map(|item| {
            let trimmed = item.trim();
            if trimmed.is_empty() {
                None
            } else {
                Some(normalize_path_lossy(PathBuf::from(trimmed)))
            }
        })
        .collect::<Vec<_>>();

    Ok(Some(dirs))
}

fn read_positive_duration_env(key: &'static str) -> Result<Option<Duration>, AgentConfigError> {
    let raw = match env::var(key) {
        Ok(value) => value,
        Err(env::VarError::NotPresent) => return Ok(None),
        Err(error) => {
            return Err(AgentConfigError::InvalidEnv {
                key,
                value: String::new(),
                message: error.to_string(),
            });
        }
    };

    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err(AgentConfigError::InvalidEnv {
            key,
            value: raw,
            message: "expected positive integer".to_string(),
        });
    }

    let secs = trimmed
        .parse::<u64>()
        .map_err(|_| AgentConfigError::InvalidEnv {
            key,
            value: raw.clone(),
            message: "expected positive integer".to_string(),
        })?;

    Ok(Some(Duration::from_secs(secs)))
}

fn nonempty_trimmed(value: String) -> Option<String> {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        None
    } else {
        Some(trimmed.to_string())
    }
}

fn normalize_root_dirs(paths: Vec<PathBuf>) -> Vec<PathBuf> {
    paths
        .into_iter()
        .filter(|path| !path.as_os_str().is_empty())
        .map(normalize_path_lossy)
        .collect()
}

#[cfg(test)]
mod tests {
    use std::{
        path::PathBuf,
        sync::{Mutex, MutexGuard, OnceLock},
    };

    use tempfile::TempDir;

    use crate::path_guard::normalize_path_lossy;

    use super::{
        AgentConfig, AgentConfigError, DEFAULT_CONFIG_FILE_NAME, ENV_AGENT_CONFIG_PATH,
        ENV_AGENT_ID, ENV_AGENT_TOKEN, ENV_DISPLAY_NAME, ENV_HEARTBEAT_SECS, ENV_HOSTNAME,
        ENV_RECONNECT_SECS, ENV_ROOT_DIRS, ENV_SERVER_URL,
    };

    static ENV_LOCK: OnceLock<Mutex<()>> = OnceLock::new();

    fn env_lock() -> &'static Mutex<()> {
        ENV_LOCK.get_or_init(|| Mutex::new(()))
    }

    struct TestContext {
        _guard: MutexGuard<'static, ()>,
        original_cwd: PathBuf,
        original_env: Vec<(&'static str, Option<String>)>,
        temp_dir: TempDir,
    }

    impl TestContext {
        fn new() -> Self {
            let guard = env_lock().lock().unwrap_or_else(|error| error.into_inner());
            let temp_dir = TempDir::new().expect("create temp dir");
            let original_cwd = std::env::current_dir().expect("current dir");
            let original_env = tracked_env_keys()
                .into_iter()
                .map(|key| (key, std::env::var(key).ok()))
                .collect::<Vec<_>>();

            std::env::set_current_dir(temp_dir.path()).expect("set current dir");
            for key in tracked_env_keys() {
                unsafe {
                    std::env::remove_var(key);
                }
            }

            Self {
                _guard: guard,
                original_cwd,
                original_env,
                temp_dir,
            }
        }

        fn path(&self, name: &str) -> PathBuf {
            self.temp_dir.path().join(name)
        }

        fn write_default_config(&self, contents: &str) {
            std::fs::write(self.path(DEFAULT_CONFIG_FILE_NAME), contents).expect("write config");
        }

        fn write_named_config(&self, name: &str, contents: &str) -> PathBuf {
            let path = self.path(name);
            std::fs::write(&path, contents).expect("write named config");
            path
        }

        fn set_env(&self, key: &str, value: &str) {
            unsafe {
                std::env::set_var(key, value);
            }
        }
    }

    impl Drop for TestContext {
        fn drop(&mut self) {
            std::env::set_current_dir(&self.original_cwd).expect("restore current dir");
            for (key, value) in &self.original_env {
                match value {
                    Some(value) => unsafe {
                        std::env::set_var(key, value);
                    },
                    None => unsafe {
                        std::env::remove_var(key);
                    },
                }
            }
        }
    }

    fn tracked_env_keys() -> Vec<&'static str> {
        vec![
            ENV_AGENT_CONFIG_PATH,
            ENV_SERVER_URL,
            ENV_AGENT_ID,
            ENV_AGENT_TOKEN,
            ENV_DISPLAY_NAME,
            ENV_HOSTNAME,
            ENV_ROOT_DIRS,
            ENV_HEARTBEAT_SECS,
            ENV_RECONNECT_SECS,
        ]
    }

    #[test]
    fn loads_defaults_without_env_or_file() {
        let _context = TestContext::new();

        let config = AgentConfig::load().expect("load defaults");

        assert_eq!(config.server_url, "ws://127.0.0.1:8080/ws/agent");
        assert_eq!(config.agent_id, "agent-dev-001");
        assert_eq!(config.display_name, "Local Agent");
        assert_eq!(
            config.root_dirs,
            vec![normalize_path_lossy(
                std::env::current_dir().expect("current dir")
            )]
        );
        assert_eq!(config.heartbeat_interval.as_secs(), 3);
        assert_eq!(config.reconnect_backoff.as_secs(), 2);
    }

    #[test]
    fn loads_default_yaml_from_current_dir() {
        let context = TestContext::new();
        context.write_default_config(
            r#"
server_url: ws://127.0.0.1:9000/ws/agent
agent_id: yaml-agent
display_name: YAML Agent
hostname: yaml-host
root_dirs:
  - /tmp/from-yaml
heartbeat_secs: 5
reconnect_secs: 4
"#,
        );

        let config = AgentConfig::load().expect("load yaml");

        assert_eq!(config.server_url, "ws://127.0.0.1:9000/ws/agent");
        assert_eq!(config.agent_id, "yaml-agent");
        assert_eq!(config.display_name, "YAML Agent");
        assert_eq!(config.hostname, "yaml-host");
        assert_eq!(config.root_dirs, vec![PathBuf::from("/tmp/from-yaml")]);
        assert_eq!(config.heartbeat_interval.as_secs(), 5);
        assert_eq!(config.reconnect_backoff.as_secs(), 4);
    }

    #[test]
    fn loads_explicit_config_path() {
        let context = TestContext::new();
        let path = context.write_named_config(
            "custom-agent.yaml",
            r#"
agent_id: explicit-agent
display_name: Explicit Agent
hostname: explicit-host
root_dirs:
  - /tmp/explicit-root
"#,
        );
        context.set_env(ENV_AGENT_CONFIG_PATH, path.to_string_lossy().as_ref());

        let config = AgentConfig::load().expect("load explicit config");

        assert_eq!(config.agent_id, "explicit-agent");
        assert_eq!(config.display_name, "Explicit Agent");
        assert_eq!(config.hostname, "explicit-host");
        assert_eq!(config.root_dirs, vec![PathBuf::from("/tmp/explicit-root")]);
    }

    #[test]
    fn rejects_missing_explicit_config_path() {
        let context = TestContext::new();
        let missing = context.path("missing-agent.yaml");
        context.set_env(ENV_AGENT_CONFIG_PATH, missing.to_string_lossy().as_ref());

        let error = AgentConfig::load().unwrap_err();

        assert_eq!(error, AgentConfigError::ConfigPathNotFound(missing));
    }

    #[test]
    fn rejects_invalid_yaml() {
        let context = TestContext::new();
        context.write_default_config("agent_id: [");

        let error = AgentConfig::load().unwrap_err();

        assert!(matches!(error, AgentConfigError::ConfigParseFailed { .. }));
    }

    #[test]
    fn env_overrides_file_values() {
        let context = TestContext::new();
        context.write_default_config(
            r#"
server_url: ws://127.0.0.1:9000/ws/agent
agent_id: yaml-agent
display_name: YAML Agent
hostname: yaml-host
root_dirs:
  - /tmp/from-yaml
heartbeat_secs: 5
reconnect_secs: 4
"#,
        );
        context.set_env(ENV_AGENT_ID, "env-agent");
        context.set_env(ENV_DISPLAY_NAME, "Env Agent");
        context.set_env(ENV_SERVER_URL, "ws://127.0.0.1:7000/ws/agent");

        let config = AgentConfig::load().expect("load with env override");

        assert_eq!(config.agent_id, "env-agent");
        assert_eq!(config.display_name, "Env Agent");
        assert_eq!(config.server_url, "ws://127.0.0.1:7000/ws/agent");
        assert_eq!(config.hostname, "yaml-host");
    }

    #[test]
    fn env_root_dirs_override_file_root_dirs() {
        let context = TestContext::new();
        context.write_default_config(
            r#"
agent_id: yaml-agent
display_name: YAML Agent
hostname: yaml-host
root_dirs:
  - /tmp/from-yaml
"#,
        );
        context.set_env(ENV_ROOT_DIRS, "/tmp/from-env,/tmp/second-root");

        let config = AgentConfig::load().expect("load env root dirs");

        assert_eq!(
            config.root_dirs,
            vec![
                PathBuf::from("/tmp/from-env"),
                PathBuf::from("/tmp/second-root")
            ]
        );
    }

    #[test]
    fn blank_agent_token_env_is_ignored() {
        let context = TestContext::new();
        context.write_default_config(
            r#"
agent_id: yaml-agent
agent_token: from-file
display_name: YAML Agent
hostname: yaml-host
root_dirs:
  - /tmp/from-yaml
"#,
        );
        context.set_env(ENV_AGENT_TOKEN, "   ");

        let config = AgentConfig::load().expect("load blank token env");

        assert_eq!(config.agent_token.as_deref(), Some("from-file"));
    }

    #[test]
    fn rejects_zero_heartbeat() {
        let context = TestContext::new();
        context.set_env(ENV_HEARTBEAT_SECS, "0");

        let error = AgentConfig::load().unwrap_err();

        assert_eq!(
            error,
            AgentConfigError::InvalidField {
                field: "heartbeat_secs",
                message: "must be greater than 0".to_string(),
            }
        );
    }

    #[test]
    fn rejects_invalid_reconnect_env() {
        let context = TestContext::new();
        context.set_env(ENV_RECONNECT_SECS, "abc");

        let error = AgentConfig::load().unwrap_err();

        assert_eq!(
            error,
            AgentConfigError::InvalidEnv {
                key: ENV_RECONNECT_SECS,
                value: "abc".to_string(),
                message: "expected positive integer".to_string(),
            }
        );
    }

    #[test]
    fn pure_env_mode_remains_supported() {
        let context = TestContext::new();
        context.set_env(ENV_SERVER_URL, "ws://127.0.0.1:9999/ws/agent");
        context.set_env(ENV_AGENT_ID, "env-only-agent");
        context.set_env(ENV_DISPLAY_NAME, "Env Only Agent");
        context.set_env(ENV_HOSTNAME, "env-only-host");
        context.set_env(ENV_ROOT_DIRS, "/tmp/env-only");
        context.set_env(ENV_HEARTBEAT_SECS, "7");
        context.set_env(ENV_RECONNECT_SECS, "6");

        let config = AgentConfig::load().expect("load env only");

        assert_eq!(config.server_url, "ws://127.0.0.1:9999/ws/agent");
        assert_eq!(config.agent_id, "env-only-agent");
        assert_eq!(config.display_name, "Env Only Agent");
        assert_eq!(config.hostname, "env-only-host");
        assert_eq!(config.root_dirs, vec![PathBuf::from("/tmp/env-only")]);
        assert_eq!(config.heartbeat_interval.as_secs(), 7);
        assert_eq!(config.reconnect_backoff.as_secs(), 6);
    }
}
