use std::{env, io};

use tracing_subscriber::EnvFilter;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum LogFormat {
    Text,
    Json,
}

impl LogFormat {
    pub fn from_env() -> Self {
        match env::var("ONEKEY_LOG_FORMAT")
            .ok()
            .as_deref()
            .map(str::trim)
            .map(str::to_ascii_lowercase)
            .as_deref()
        {
            Some("json") => Self::Json,
            _ => Self::Text,
        }
    }
}

pub fn init_tracing() -> io::Result<LogFormat> {
    let log_format = LogFormat::from_env();
    let env_filter = EnvFilter::from_default_env();

    match log_format {
        LogFormat::Text => tracing_subscriber::fmt()
            .with_env_filter(env_filter)
            .with_target(false)
            .try_init()
            .map_err(|error| io::Error::other(error.to_string()))?,
        LogFormat::Json => tracing_subscriber::fmt()
            .with_env_filter(env_filter)
            .with_target(false)
            .json()
            .flatten_event(true)
            .with_current_span(false)
            .with_span_list(false)
            .try_init()
            .map_err(|error| io::Error::other(error.to_string()))?,
    }

    Ok(log_format)
}

#[cfg(test)]
mod tests {
    use super::LogFormat;

    #[test]
    fn defaults_to_text() {
        unsafe {
            std::env::remove_var("ONEKEY_LOG_FORMAT");
        }
        assert_eq!(LogFormat::from_env(), LogFormat::Text);
    }

    #[test]
    fn parses_json_format() {
        unsafe {
            std::env::set_var("ONEKEY_LOG_FORMAT", "json");
        }
        assert_eq!(LogFormat::from_env(), LogFormat::Json);
        unsafe {
            std::env::remove_var("ONEKEY_LOG_FORMAT");
        }
    }

    #[test]
    fn falls_back_to_text_for_unknown_values() {
        unsafe {
            std::env::set_var("ONEKEY_LOG_FORMAT", "pretty");
        }
        assert_eq!(LogFormat::from_env(), LogFormat::Text);
        unsafe {
            std::env::remove_var("ONEKEY_LOG_FORMAT");
        }
    }
}
