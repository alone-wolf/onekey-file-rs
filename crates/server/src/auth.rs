use axum::http::{HeaderMap, header};
use base64::{Engine as _, engine::general_purpose::STANDARD};
use jsonwebtoken::{Algorithm, Header, Validation, decode, encode};
use onekey_files_common::{ApiError, CurrentUser, ErrorCode, LoginResponse};
use serde::{Deserialize, Serialize};
use time::OffsetDateTime;
use tracing::{debug, info, warn};
use uuid::Uuid;

use crate::state::{ActiveJwtSession, AppState};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct JwtClaims {
    pub sub: String,
    pub username: String,
    pub iat: i64,
    pub exp: i64,
    pub jti: String,
}

#[derive(Debug, Clone)]
pub struct AuthenticatedUser {
    pub username: String,
    pub jti: String,
}

pub async fn login_with_basic_headers(
    state: &AppState,
    headers: &HeaderMap,
) -> Result<LoginResponse, ApiError> {
    let (username, password) = extract_basic_credentials(headers)?;
    info!(
        component = "server",
        event = "web.login",
        outcome = "attempt",
        username = %username,
        "processing web login"
    );
    let Some(config) = state.web_auth_config() else {
        warn!(
            component = "server",
            event = "web.login",
            outcome = "failed",
            username = %username,
            error_code = ?ErrorCode::InvalidConfiguration,
            "web auth is not configured"
        );
        return Err(ApiError::new(
            ErrorCode::InvalidConfiguration,
            "web auth is not configured",
        ));
    };
    if username != config.username || password != config.password {
        warn!(
            component = "server",
            event = "web.login",
            outcome = "failed",
            username = %username,
            error_code = ?ErrorCode::Unauthorized,
            "invalid username or password"
        );
        return Err(ApiError::new(
            ErrorCode::Unauthorized,
            "invalid username or password",
        ));
    }
    issue_login_response(state, &username).await
}

pub async fn issue_login_response(
    state: &AppState,
    username: &str,
) -> Result<LoginResponse, ApiError> {
    let issued_at = OffsetDateTime::now_utc();
    let expires_at = issued_at
        + time::Duration::try_from(state.jwt_expires())
            .map_err(|_| ApiError::new(ErrorCode::InternalError, "invalid jwt expires"))?;
    let jti = Uuid::new_v4().to_string();
    let claims = JwtClaims {
        sub: username.to_string(),
        username: username.to_string(),
        iat: issued_at.unix_timestamp(),
        exp: expires_at.unix_timestamp(),
        jti: jti.clone(),
    };
    let token = encode(&Header::default(), &claims, state.jwt_encoding_key())
        .map_err(|error| ApiError::new(ErrorCode::InternalError, error.to_string()))?;
    state
        .insert_active_session(
            jti,
            ActiveJwtSession {
                username: username.to_string(),
                issued_at,
                expires_at,
                last_seen_at: issued_at,
            },
        )
        .await;
    info!(
        component = "server",
        event = "web.login",
        outcome = "completed",
        username = %username,
        jti = %claims.jti,
        expires_in_secs = state.jwt_expires().as_secs(),
        "web login succeeded"
    );

    Ok(LoginResponse {
        token,
        token_type: "Bearer".to_string(),
        expires_in: state.jwt_expires().as_secs(),
        user: CurrentUser {
            username: username.to_string(),
        },
    })
}

pub async fn authenticate_bearer_headers(
    state: &AppState,
    headers: &HeaderMap,
) -> Result<AuthenticatedUser, ApiError> {
    let token = extract_bearer_token(headers)?;
    authenticate_bearer_token(state, &token).await
}

pub async fn authenticate_bearer_token(
    state: &AppState,
    token: &str,
) -> Result<AuthenticatedUser, ApiError> {
    let mut validation = Validation::new(Algorithm::HS256);
    validation.validate_exp = true;
    let data =
        decode::<JwtClaims>(token, state.jwt_decoding_key(), &validation).map_err(map_jwt_error)?;
    let claims = data.claims;
    let Some(session) = state.get_active_session(&claims.jti).await else {
        warn!(
            component = "server",
            event = "jwt",
            outcome = "rejected",
            username = %claims.username,
            jti = %claims.jti,
            error_code = ?ErrorCode::InvalidToken,
            "jwt session is no longer active"
        );
        return Err(ApiError::new(
            ErrorCode::InvalidToken,
            "jwt session is no longer active",
        ));
    };
    if session.expires_at.unix_timestamp() < OffsetDateTime::now_utc().unix_timestamp() {
        let _ = state.revoke_active_session(&claims.jti).await;
        warn!(
            component = "server",
            event = "jwt",
            outcome = "expired",
            username = %claims.username,
            jti = %claims.jti,
            error_code = ?ErrorCode::TokenExpired,
            "jwt has expired"
        );
        return Err(ApiError::new(ErrorCode::TokenExpired, "jwt has expired"));
    }
    state.touch_active_session(&claims.jti).await;
    debug!(
        component = "server",
        event = "jwt",
        outcome = "accepted",
        username = %claims.username,
        jti = %claims.jti,
        "jwt accepted"
    );
    Ok(AuthenticatedUser {
        username: claims.username,
        jti: claims.jti,
    })
}

pub async fn logout_bearer_headers(state: &AppState, headers: &HeaderMap) -> Result<(), ApiError> {
    let token = extract_bearer_token(headers)?;
    let user = authenticate_bearer_token(state, &token).await?;
    state.revoke_active_session(&user.jti).await;
    info!(
        component = "server",
        event = "web.logout",
        outcome = "completed",
        username = %user.username,
        jti = %user.jti,
        "web logout succeeded"
    );
    Ok(())
}

pub fn extract_basic_credentials(headers: &HeaderMap) -> Result<(String, String), ApiError> {
    let value = extract_authorization_header(headers)?;
    let encoded = value
        .strip_prefix("Basic ")
        .ok_or_else(|| ApiError::new(ErrorCode::Unauthorized, "basic auth required"))?;
    let decoded = STANDARD
        .decode(encoded.as_bytes())
        .map_err(|_| ApiError::new(ErrorCode::Unauthorized, "invalid basic auth encoding"))?;
    let decoded = String::from_utf8(decoded)
        .map_err(|_| ApiError::new(ErrorCode::Unauthorized, "invalid basic auth payload"))?;
    let Some((username, password)) = decoded.split_once(':') else {
        return Err(ApiError::new(
            ErrorCode::Unauthorized,
            "invalid basic auth payload",
        ));
    };
    Ok((username.to_string(), password.to_string()))
}

pub fn extract_bearer_token(headers: &HeaderMap) -> Result<String, ApiError> {
    let value = extract_authorization_header(headers)?;
    let token = value
        .strip_prefix("Bearer ")
        .ok_or_else(|| ApiError::new(ErrorCode::Unauthorized, "bearer token required"))?;
    if token.trim().is_empty() {
        return Err(ApiError::new(
            ErrorCode::Unauthorized,
            "bearer token required",
        ));
    }
    Ok(token.to_string())
}

fn extract_authorization_header(headers: &HeaderMap) -> Result<String, ApiError> {
    headers
        .get(header::AUTHORIZATION)
        .and_then(|value| value.to_str().ok())
        .map(ToOwned::to_owned)
        .ok_or_else(|| ApiError::new(ErrorCode::Unauthorized, "authorization header missing"))
}

fn map_jwt_error(error: jsonwebtoken::errors::Error) -> ApiError {
    use jsonwebtoken::errors::ErrorKind;

    match error.kind() {
        ErrorKind::ExpiredSignature => {
            warn!(
                component = "server",
                event = "jwt",
                outcome = "expired",
                error_code = ?ErrorCode::TokenExpired,
                "jwt signature expired"
            );
            ApiError::new(ErrorCode::TokenExpired, "jwt has expired")
        }
        _ => {
            warn!(
                component = "server",
                event = "jwt",
                outcome = "rejected",
                error_code = ?ErrorCode::InvalidToken,
                "invalid jwt"
            );
            ApiError::new(ErrorCode::InvalidToken, "invalid jwt")
        }
    }
}
