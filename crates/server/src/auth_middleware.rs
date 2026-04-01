use axum::{extract::State, http::Request, middleware::Next, response::IntoResponse};

use crate::{auth, handlers::AppError, state::AppState};

pub async fn require_jwt(
    State(state): State<AppState>,
    mut request: Request<axum::body::Body>,
    next: Next,
) -> Result<impl IntoResponse, AppError> {
    if !state.web_auth_enabled() {
        return Ok(next.run(request).await);
    }
    let user = auth::authenticate_bearer_headers(&state, request.headers()).await?;
    request.extensions_mut().insert(user);
    Ok(next.run(request).await)
}
