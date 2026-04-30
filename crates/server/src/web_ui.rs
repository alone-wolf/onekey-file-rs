use std::borrow::Cow;

use axum::{
    Router,
    body::Body,
    extract::Path,
    http::{HeaderValue, StatusCode, header::CONTENT_TYPE},
    response::{IntoResponse, Response},
    routing::get,
};
use mime_guess::mime;
use rust_embed::RustEmbed;
use tracing::warn;

use crate::state::AppState;

#[derive(RustEmbed)]
#[folder = "../../web/dist"]
struct WebUiAssets;

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/", get(index))
        .route("/app.js", get(app_js))
        .route("/style.css", get(style_css))
        .route("/assets/{*path}", get(assets))
        .route("/chunks/{*path}", get(chunks))
}

async fn index() -> Response {
    serve_asset("index.html")
}

async fn app_js() -> Response {
    serve_asset("app.js")
}

async fn style_css() -> Response {
    serve_asset("style.css")
}

async fn assets(Path(path): Path<String>) -> Response {
    serve_prefixed_asset("assets", path)
}

async fn chunks(Path(path): Path<String>) -> Response {
    serve_prefixed_asset("chunks", path)
}

fn serve_prefixed_asset(prefix: &str, path: String) -> Response {
    let asset_path = format!("{prefix}/{}", normalize_wildcard_path(&path));
    serve_asset(&asset_path)
}

fn normalize_wildcard_path(path: &str) -> &str {
    path.strip_prefix('/').unwrap_or(path)
}

fn serve_asset(path: &str) -> Response {
    match WebUiAssets::get(path) {
        Some(asset) => asset_response(path, asset.data),
        None => {
            warn!(
                component = "server",
                event = "server.web_ui.asset_missing",
                asset_path = %path,
                "web ui asset not found"
            );
            StatusCode::NOT_FOUND.into_response()
        }
    }
}

fn asset_response(path: &str, bytes: Cow<'static, [u8]>) -> Response {
    let mut response = Response::new(Body::from(bytes.into_owned()));
    response
        .headers_mut()
        .insert(CONTENT_TYPE, content_type_header(path));
    response
}

fn content_type_header(path: &str) -> HeaderValue {
    match path {
        "index.html" => HeaderValue::from_static("text/html; charset=utf-8"),
        "app.js" => HeaderValue::from_static("text/javascript; charset=utf-8"),
        "style.css" => HeaderValue::from_static("text/css; charset=utf-8"),
        _ => {
            let mime = mime_guess::from_path(path).first_or(mime::APPLICATION_OCTET_STREAM);
            HeaderValue::from_str(mime.essence_str())
                .unwrap_or_else(|_| HeaderValue::from_static("application/octet-stream"))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::content_type_header;

    #[test]
    fn infers_explicit_content_types_for_core_assets() {
        assert_eq!(
            content_type_header("index.html"),
            "text/html; charset=utf-8"
        );
        assert_eq!(
            content_type_header("app.js"),
            "text/javascript; charset=utf-8"
        );
        assert_eq!(content_type_header("style.css"), "text/css; charset=utf-8");
    }

    #[test]
    fn falls_back_to_mime_guess_for_other_assets() {
        assert_eq!(content_type_header("assets/logo.svg"), "image/svg+xml");
        assert_eq!(
            content_type_header("chunks/feature.bin"),
            "application/octet-stream"
        );
    }
}
