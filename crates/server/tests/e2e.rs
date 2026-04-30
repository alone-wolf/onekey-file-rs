use std::{
    collections::HashMap, io::Read, net::SocketAddr, path::PathBuf, sync::Once, time::Duration,
};

use futures::{SinkExt, StreamExt};
use onekey_files_agent::{config::AgentConfig, runtime::AgentRuntime};
use onekey_files_common::{AgentNode, AppConfigResponse, CurrentUser, ErrorCode, LoginResponse};
use onekey_files_server::{
    app,
    config::{AuthConfig, ServerConfig, WebAuthConfig},
    event::AcceptedTaskResponse,
    state::AppState,
};
use reqwest::Client;
use tempfile::tempdir;
use tokio::{net::TcpListener, sync::watch, task::JoinHandle};
use tokio_tungstenite::{connect_async, tungstenite::Message};
use zip::ZipArchive;

static INIT: Once = Once::new();

fn init_tracing() {
    INIT.call_once(|| {
        let _ = tracing_subscriber::fmt()
            .with_test_writer()
            .with_target(false)
            .try_init();
    });
}

#[tokio::test(flavor = "multi_thread", worker_threads = 4)]
async fn end_to_end_remote_file_flow() {
    init_tracing();

    let workspace = tempdir().expect("tempdir");
    let root = workspace.path().join("agent-root");
    std::fs::create_dir_all(&root).expect("root dir");
    std::fs::write(root.join("hello.txt"), b"hello world").expect("seed file");
    std::fs::create_dir_all(root.join("docs")).expect("docs dir");
    std::fs::write(root.join("docs/note.txt"), b"from docs").expect("note file");
    std::fs::write(root.join(".secret.log"), b"hidden log").expect("hidden file");

    let (server_addr, _server_state, server_tx, server_handle) = spawn_server().await;
    let (agent_tx, agent_handle) =
        spawn_agent(server_addr, root.clone(), "agent-e2e-01", None).await;
    let client = Client::new();
    let base = format!("http://{server_addr}");

    wait_for_agent(&client, &base, "agent-e2e-01", None).await;

    let agents = client
        .get(format!("{base}/api/agents"))
        .send()
        .await
        .expect("get agents")
        .json::<Vec<AgentNode>>()
        .await
        .expect("decode agents");
    assert_eq!(agents[0].agent_id, "agent-e2e-01");

    let root_path = root.to_string_lossy().to_string();
    let list = client
        .get(format!(
            "{base}/api/agents/agent-e2e-01/files?path={}",
            urlencoding::encode(&root_path)
        ))
        .send()
        .await
        .expect("list files")
        .error_for_status()
        .expect("list files ok")
        .json::<serde_json::Value>()
        .await
        .expect("list json");
    assert!(
        list["entries"]
            .as_array()
            .expect("entries")
            .iter()
            .any(|entry| entry["name"] == "hello.txt")
    );

    let search_non_recursive = client
        .post(format!("{base}/api/files/search"))
        .json(&serde_json::json!({
            "agent_id": "agent-e2e-01",
            "base_path": root_path,
            "recursive": false,
            "name": "note",
            "name_match_mode": "contains",
            "file_types": ["file"],
            "extensions": [],
            "size_min": null,
            "size_max": null,
            "modified_after": null,
            "modified_before": null,
            "include_hidden": false,
            "case_sensitive": false,
            "limit": 500
        }))
        .send()
        .await
        .expect("search non recursive")
        .error_for_status()
        .expect("search non recursive ok")
        .json::<serde_json::Value>()
        .await
        .expect("search non recursive json");
    assert_eq!(search_non_recursive["total"], 0);

    let search_recursive = client
        .post(format!("{base}/api/files/search"))
        .json(&serde_json::json!({
            "agent_id": "agent-e2e-01",
            "base_path": root.to_string_lossy().to_string(),
            "recursive": true,
            "name": "note",
            "name_match_mode": "contains",
            "file_types": ["file"],
            "extensions": ["txt"],
            "size_min": null,
            "size_max": null,
            "modified_after": null,
            "modified_before": null,
            "include_hidden": false,
            "case_sensitive": false,
            "limit": 500
        }))
        .send()
        .await
        .expect("search recursive")
        .error_for_status()
        .expect("search recursive ok")
        .json::<serde_json::Value>()
        .await
        .expect("search recursive json");
    assert_eq!(search_recursive["total"], 1);
    assert_eq!(search_recursive["items"][0]["name"], "note.txt");

    let search_hidden_excluded = client
        .post(format!("{base}/api/files/search"))
        .json(&serde_json::json!({
            "agent_id": "agent-e2e-01",
            "base_path": root.to_string_lossy().to_string(),
            "recursive": true,
            "name": ".secret",
            "name_match_mode": "prefix",
            "file_types": ["file"],
            "extensions": ["log"],
            "size_min": null,
            "size_max": null,
            "modified_after": null,
            "modified_before": null,
            "include_hidden": false,
            "case_sensitive": false,
            "limit": 500
        }))
        .send()
        .await
        .expect("search hidden excluded")
        .error_for_status()
        .expect("search hidden excluded ok")
        .json::<serde_json::Value>()
        .await
        .expect("search hidden excluded json");
    assert_eq!(search_hidden_excluded["total"], 0);

    let search_hidden_included = client
        .post(format!("{base}/api/files/search"))
        .json(&serde_json::json!({
            "agent_id": "agent-e2e-01",
            "base_path": root.to_string_lossy().to_string(),
            "recursive": true,
            "name": ".secret",
            "name_match_mode": "prefix",
            "file_types": ["file"],
            "extensions": ["log"],
            "size_min": null,
            "size_max": null,
            "modified_after": null,
            "modified_before": null,
            "include_hidden": true,
            "case_sensitive": false,
            "limit": 500
        }))
        .send()
        .await
        .expect("search hidden included")
        .error_for_status()
        .expect("search hidden included ok")
        .json::<serde_json::Value>()
        .await
        .expect("search hidden included json");
    assert_eq!(search_hidden_included["total"], 1);
    assert_eq!(search_hidden_included["items"][0]["name"], ".secret.log");

    let stat = client
        .get(format!(
            "{base}/api/agents/agent-e2e-01/file/stat?path={}",
            urlencoding::encode(&root.join("hello.txt").to_string_lossy())
        ))
        .send()
        .await
        .expect("stat file")
        .error_for_status()
        .expect("stat ok")
        .json::<serde_json::Value>()
        .await
        .expect("stat json");
    assert_eq!(stat["entry"]["name"], "hello.txt");

    let hash = client
        .post(format!("{base}/api/agents/agent-e2e-01/file/hash"))
        .json(&serde_json::json!({
            "task_id": "",
            "path": root.join("hello.txt").to_string_lossy().to_string(),
            "algorithm": "sha256"
        }))
        .send()
        .await
        .expect("hash")
        .error_for_status()
        .expect("hash ok")
        .json::<AcceptedTaskResponse>()
        .await
        .expect("hash json");
    let hash_task = wait_for_task_status(&client, &base, &hash.task_id, "completed", None).await;
    assert_eq!(hash_task["result"]["algorithm"], "sha256");
    assert_eq!(
        hash_task["result"]["digest"],
        "b94d27b9934d3e08a52e52d7da7dabfac484efe37a5380ee9088f7ace2efcde9"
    );

    let invalid_algorithm = client
        .post(format!("{base}/api/agents/agent-e2e-01/file/hash"))
        .json(&serde_json::json!({
            "task_id": "",
            "path": root.join("hello.txt").to_string_lossy().to_string(),
            "algorithm": "crc32"
        }))
        .send()
        .await
        .expect("invalid algorithm hash")
        .error_for_status()
        .expect("invalid algorithm accepted")
        .json::<AcceptedTaskResponse>()
        .await
        .expect("invalid algorithm response");
    let invalid_algorithm_task =
        wait_for_task_status(&client, &base, &invalid_algorithm.task_id, "failed", None).await;
    assert!(
        invalid_algorithm_task["message"]
            .as_str()
            .expect("invalid algorithm message")
            .contains("unsupported hash algorithm")
    );

    let directory_hash = client
        .post(format!("{base}/api/agents/agent-e2e-01/file/hash"))
        .json(&serde_json::json!({
            "task_id": "",
            "path": root.join("docs").to_string_lossy().to_string(),
            "algorithm": "sha256"
        }))
        .send()
        .await
        .expect("directory hash")
        .error_for_status()
        .expect("directory hash accepted")
        .json::<AcceptedTaskResponse>()
        .await
        .expect("directory hash response");
    let directory_hash_task =
        wait_for_task_status(&client, &base, &directory_hash.task_id, "failed", None).await;
    assert!(
        directory_hash_task["message"]
            .as_str()
            .expect("directory hash message")
            .contains("not a file")
    );

    client
        .post(format!("{base}/api/agents/agent-e2e-01/file/mkdir"))
        .json(&serde_json::json!({
            "path": root.join("created").to_string_lossy().to_string()
        }))
        .send()
        .await
        .expect("mkdir")
        .error_for_status()
        .expect("mkdir ok");
    assert!(root.join("created").exists());

    client
        .post(format!("{base}/api/agents/agent-e2e-01/file/rename"))
        .json(&serde_json::json!({
            "path": root.join("hello.txt").to_string_lossy().to_string(),
            "new_name": "hello-renamed.txt",
            "overwrite": false
        }))
        .send()
        .await
        .expect("rename")
        .error_for_status()
        .expect("rename ok");
    assert!(root.join("hello-renamed.txt").exists());

    client
        .post(format!("{base}/api/agents/agent-e2e-01/file/move"))
        .json(&serde_json::json!({
            "src_path": root.join("hello-renamed.txt").to_string_lossy().to_string(),
            "dst_path": root.join("created/hello-moved.txt").to_string_lossy().to_string(),
            "overwrite": false
        }))
        .send()
        .await
        .expect("move")
        .error_for_status()
        .expect("move ok");
    assert!(root.join("created/hello-moved.txt").exists());

    let upload = client
        .post(format!(
            "{base}/api/agents/agent-e2e-01/file/upload?path={}",
            urlencoding::encode(&root.join("uploaded.txt").to_string_lossy())
        ))
        .body("uploaded through relay")
        .send()
        .await
        .expect("upload")
        .error_for_status()
        .expect("upload ok")
        .json::<serde_json::Value>()
        .await
        .expect("upload json");
    assert_eq!(upload["status"], "completed");
    assert_eq!(
        std::fs::read(root.join("uploaded.txt")).expect("uploaded file"),
        b"uploaded through relay"
    );

    let downloaded = client
        .get(format!(
            "{base}/api/agents/agent-e2e-01/file/download?path={}",
            urlencoding::encode(&root.join("uploaded.txt").to_string_lossy())
        ))
        .send()
        .await
        .expect("download")
        .error_for_status()
        .expect("download ok")
        .bytes()
        .await
        .expect("download body");
    assert_eq!(downloaded.as_ref(), b"uploaded through relay");

    let downloaded_zip = client
        .post(format!("{base}/api/agents/agent-e2e-01/file/download-zip"))
        .json(&serde_json::json!({
            "source_paths": [
                root.join("created").to_string_lossy().to_string(),
                root.join("uploaded.txt").to_string_lossy().to_string()
            ],
            "download_name": "selected-items.zip"
        }))
        .send()
        .await
        .expect("download zip")
        .error_for_status()
        .expect("download zip ok")
        .bytes()
        .await
        .expect("download zip body");
    let mut zip =
        ZipArchive::new(std::io::Cursor::new(downloaded_zip.to_vec())).expect("zip archive");
    assert!(zip.by_name("created/").is_ok());
    {
        let mut moved = zip.by_name("created/hello-moved.txt").expect("moved file");
        let mut moved_text = String::new();
        moved.read_to_string(&mut moved_text).expect("read moved");
        assert_eq!(moved_text, "hello world");
    }
    {
        let mut uploaded = zip.by_name("uploaded.txt").expect("uploaded file");
        let mut uploaded_text = String::new();
        uploaded
            .read_to_string(&mut uploaded_text)
            .expect("read uploaded");
        assert_eq!(uploaded_text, "uploaded through relay");
    }

    let zip_response = client
        .post(format!("{base}/api/agents/agent-e2e-01/file/zip"))
        .json(&serde_json::json!({
            "task_id": "",
            "source_paths": [root.join("created").to_string_lossy().to_string()],
            "target_path": root.join("archive.zip").to_string_lossy().to_string(),
            "overwrite": true
        }))
        .send()
        .await
        .expect("zip")
        .error_for_status()
        .expect("zip ok")
        .json::<AcceptedTaskResponse>()
        .await
        .expect("zip response");
    wait_for_task_status(&client, &base, &zip_response.task_id, "completed", None).await;
    assert!(root.join("archive.zip").exists());

    let unzip_response = client
        .post(format!("{base}/api/agents/agent-e2e-01/file/unzip"))
        .json(&serde_json::json!({
            "task_id": "",
            "archive_path": root.join("archive.zip").to_string_lossy().to_string(),
            "target_dir": root.join("unzipped").to_string_lossy().to_string(),
            "overwrite": true
        }))
        .send()
        .await
        .expect("unzip")
        .error_for_status()
        .expect("unzip ok")
        .json::<AcceptedTaskResponse>()
        .await
        .expect("unzip response");
    wait_for_task_status(&client, &base, &unzip_response.task_id, "completed", None).await;
    assert!(root.join("unzipped/created/hello-moved.txt").exists());

    let homepage = client
        .get(format!("{base}/"))
        .send()
        .await
        .expect("homepage")
        .error_for_status()
        .expect("homepage ok")
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .expect("homepage content type")
        .to_str()
        .expect("homepage content type str")
        .to_string();
    assert!(homepage.contains("text/html"));

    let homepage = client
        .get(format!("{base}/"))
        .send()
        .await
        .expect("homepage")
        .error_for_status()
        .expect("homepage ok")
        .text()
        .await
        .expect("homepage text");
    assert!(homepage.contains("onekey files"));
    assert!(homepage.contains("Tree View"));
    assert!(homepage.contains("Tasks"));

    let js = client
        .get(format!("{base}/app.js"))
        .send()
        .await
        .expect("app.js")
        .error_for_status()
        .expect("app.js ok");
    assert_eq!(
        js.headers()
            .get(reqwest::header::CONTENT_TYPE)
            .expect("app.js content type")
            .to_str()
            .expect("app.js content type str"),
        "text/javascript; charset=utf-8"
    );
    let js = js.text().await.expect("js text");
    assert!(js.contains("loadAgents"));
    assert!(js.contains("openPreview"));

    let css = client
        .get(format!("{base}/style.css"))
        .send()
        .await
        .expect("style.css")
        .error_for_status()
        .expect("style.css ok");
    assert_eq!(
        css.headers()
            .get(reqwest::header::CONTENT_TYPE)
            .expect("style.css content type")
            .to_str()
            .expect("style.css content type str"),
        "text/css; charset=utf-8"
    );
    let css = css.text().await.expect("css text");
    assert!(css.contains("button"));

    let missing_asset = client
        .get(format!("{base}/assets/does-not-exist.txt"))
        .send()
        .await
        .expect("missing asset");
    assert_eq!(missing_asset.status(), reqwest::StatusCode::NOT_FOUND);

    let preview = client
        .get(format!(
            "{base}/api/agents/agent-e2e-01/file/content?path={}",
            urlencoding::encode(&root.join("uploaded.txt").to_string_lossy())
        ))
        .send()
        .await
        .expect("preview")
        .error_for_status()
        .expect("preview ok")
        .text()
        .await
        .expect("preview text");
    assert_eq!(preview, "uploaded through relay");

    let invalid = client
        .get(format!(
            "{base}/api/agents/agent-e2e-01/file/stat?path={}",
            urlencoding::encode("/etc/passwd")
        ))
        .send()
        .await
        .expect("invalid request");
    assert_eq!(invalid.status(), reqwest::StatusCode::BAD_REQUEST);
    let invalid_json = invalid
        .json::<serde_json::Value>()
        .await
        .expect("invalid json");
    assert_eq!(
        invalid_json["code"],
        serde_json::json!(ErrorCode::InvalidPath)
    );

    let _ = agent_tx.send(true);
    let _ = server_tx.send(true);
    agent_handle.await.expect("agent join").expect("agent ok");
    server_handle
        .await
        .expect("server join")
        .expect("server ok");
}

#[tokio::test(flavor = "multi_thread", worker_threads = 4)]
async fn end_to_end_download_preserves_utf8_file_names() {
    init_tracing();

    let workspace = tempdir().expect("tempdir");
    let root = workspace.path().join("agent-root");
    std::fs::create_dir_all(&root).expect("root dir");
    std::fs::write(root.join("录音.txt"), "voice note").expect("seed utf8 file");

    let (server_addr, _server_state, server_tx, server_handle) = spawn_server().await;
    let (agent_tx, agent_handle) =
        spawn_agent(server_addr, root.clone(), "agent-e2e-utf8", None).await;
    let client = Client::new();
    let base = format!("http://{server_addr}");

    wait_for_agent(&client, &base, "agent-e2e-utf8", None).await;

    let download_response = client
        .get(format!(
            "{base}/api/agents/agent-e2e-utf8/file/download?path={}",
            urlencoding::encode(&root.join("录音.txt").to_string_lossy())
        ))
        .send()
        .await
        .expect("download utf8 file")
        .error_for_status()
        .expect("download utf8 file ok");
    let disposition = download_response
        .headers()
        .get(reqwest::header::CONTENT_DISPOSITION)
        .expect("download disposition")
        .to_str()
        .expect("download disposition str")
        .to_string();
    assert!(disposition.contains("filename=\"__.txt\""));
    assert!(disposition.contains("filename*=UTF-8''%E5%BD%95%E9%9F%B3.txt"));
    let downloaded = download_response
        .bytes()
        .await
        .expect("download utf8 file body");
    assert_eq!(downloaded.as_ref(), b"voice note");

    let zip_response = client
        .post(format!(
            "{base}/api/agents/agent-e2e-utf8/file/download-zip"
        ))
        .json(&serde_json::json!({
            "source_paths": [root.join("录音.txt").to_string_lossy().to_string()],
            "download_name": "录音.zip"
        }))
        .send()
        .await
        .expect("download utf8 zip")
        .error_for_status()
        .expect("download utf8 zip ok");
    let zip_disposition = zip_response
        .headers()
        .get(reqwest::header::CONTENT_DISPOSITION)
        .expect("zip disposition")
        .to_str()
        .expect("zip disposition str")
        .to_string();
    assert!(zip_disposition.contains("filename=\"__.zip\""));
    assert!(zip_disposition.contains("filename*=UTF-8''%E5%BD%95%E9%9F%B3.zip"));
    let zip_bytes = zip_response.bytes().await.expect("download utf8 zip body");
    let mut zip =
        ZipArchive::new(std::io::Cursor::new(zip_bytes.to_vec())).expect("utf8 zip archive");
    let mut entry = zip.by_name("录音.txt").expect("utf8 zip entry");
    let mut text = String::new();
    entry
        .read_to_string(&mut text)
        .expect("read utf8 zip entry");
    assert_eq!(text, "voice note");

    let _ = agent_tx.send(true);
    let _ = server_tx.send(true);
    agent_handle.await.expect("agent join").expect("agent ok");
    server_handle
        .await
        .expect("server join")
        .expect("server ok");
}

#[tokio::test(flavor = "multi_thread", worker_threads = 4)]
async fn web_auth_login_me_logout_and_api_protection() {
    init_tracing();

    let (server_addr, _server_state, server_tx, server_handle) =
        spawn_server_with_config(server_config_with_web_auth("admin", "secret-password")).await;
    let client = Client::new();
    let base = format!("http://{server_addr}");

    let unauthorized_agents = client
        .get(format!("{base}/api/agents"))
        .send()
        .await
        .expect("unauthorized agents");
    assert_eq!(
        unauthorized_agents.status(),
        reqwest::StatusCode::UNAUTHORIZED
    );

    let unauthorized_me = client
        .get(format!("{base}/api/auth/me"))
        .send()
        .await
        .expect("unauthorized me");
    assert_eq!(unauthorized_me.status(), reqwest::StatusCode::UNAUTHORIZED);

    let bad_login = client
        .post(format!("{base}/api/auth/login"))
        .basic_auth("admin", Some("wrong-password"))
        .send()
        .await
        .expect("bad login");
    assert_eq!(bad_login.status(), reqwest::StatusCode::UNAUTHORIZED);

    let login = login(&client, &base, "admin", "secret-password").await;
    assert_eq!(login.user.username, "admin");
    assert_eq!(login.token_type, "Bearer");
    assert!(!login.token.is_empty());

    let me = client
        .get(format!("{base}/api/auth/me"))
        .bearer_auth(&login.token)
        .send()
        .await
        .expect("me")
        .error_for_status()
        .expect("me ok")
        .json::<CurrentUser>()
        .await
        .expect("me json");
    assert_eq!(me.username, "admin");

    let app_config = client
        .get(format!("{base}/api/app/config"))
        .bearer_auth(&login.token)
        .send()
        .await
        .expect("app config")
        .error_for_status()
        .expect("app config ok")
        .json::<AppConfigResponse>()
        .await
        .expect("app config json");
    assert_eq!(app_config.auth.session_expires_in, 3600);

    let agents = client
        .get(format!("{base}/api/agents"))
        .bearer_auth(&login.token)
        .send()
        .await
        .expect("authorized agents");
    assert_eq!(agents.status(), reqwest::StatusCode::OK);

    let logout = client
        .post(format!("{base}/api/auth/logout"))
        .bearer_auth(&login.token)
        .send()
        .await
        .expect("logout");
    assert_eq!(logout.status(), reqwest::StatusCode::OK);

    let me_after_logout = client
        .get(format!("{base}/api/auth/me"))
        .bearer_auth(&login.token)
        .send()
        .await
        .expect("me after logout");
    assert_eq!(me_after_logout.status(), reqwest::StatusCode::UNAUTHORIZED);

    let _ = server_tx.send(true);
    server_handle
        .await
        .expect("server join")
        .expect("server ok");
}

#[tokio::test(flavor = "multi_thread", worker_threads = 4)]
async fn event_ws_requires_first_frame_jwt_when_web_auth_enabled() {
    init_tracing();

    let (server_addr, server_state, server_tx, server_handle) =
        spawn_server_with_config(server_config_with_web_auth("admin", "secret-password")).await;
    let client = Client::new();
    let base = format!("http://{server_addr}");
    let token = login(&client, &base, "admin", "secret-password")
        .await
        .token;

    let (timeout_socket, _) = connect_async(format!("ws://{server_addr}/api/ws/events"))
        .await
        .expect("connect timeout socket");
    expect_socket_close(timeout_socket, Duration::from_secs(6)).await;

    let (mut invalid_socket, _) = connect_async(format!("ws://{server_addr}/api/ws/events"))
        .await
        .expect("connect invalid socket");
    invalid_socket
        .send(Message::Text(
            serde_json::json!({
                "type": "auth",
                "token": "invalid-jwt"
            })
            .to_string()
            .into(),
        ))
        .await
        .expect("send invalid auth");
    expect_socket_close(invalid_socket, Duration::from_secs(2)).await;

    let (mut valid_socket, _) = connect_async(format!("ws://{server_addr}/api/ws/events"))
        .await
        .expect("connect valid socket");
    valid_socket
        .send(Message::Text(
            serde_json::json!({
                "type": "auth",
                "token": token
            })
            .to_string()
            .into(),
        ))
        .await
        .expect("send valid auth");

    server_state.broadcast_event("test.event", &serde_json::json!({ "ok": true }));
    let next = tokio::time::timeout(Duration::from_secs(2), valid_socket.next())
        .await
        .expect("wait event");
    let Some(Ok(Message::Text(text))) = next else {
        panic!("expected event payload after successful websocket auth");
    };
    let payload: serde_json::Value = serde_json::from_str(&text).expect("event json");
    assert_eq!(payload["kind"], "test.event");
    assert_eq!(payload["payload"]["ok"], true);

    let _ = valid_socket.close(None).await;
    let _ = server_tx.send(true);
    server_handle
        .await
        .expect("server join")
        .expect("server ok");
}

#[tokio::test(flavor = "multi_thread", worker_threads = 4)]
async fn agent_token_auth_controls_registration() {
    init_tracing();

    let workspace = tempdir().expect("tempdir");
    let valid_root = workspace.path().join("valid-root");
    let missing_root = workspace.path().join("missing-root");
    let wrong_root = workspace.path().join("wrong-root");
    std::fs::create_dir_all(&valid_root).expect("valid root");
    std::fs::create_dir_all(&missing_root).expect("missing root");
    std::fs::create_dir_all(&wrong_root).expect("wrong root");

    let mut agent_tokens = HashMap::new();
    agent_tokens.insert("agent-valid".to_string(), "token-valid".to_string());
    agent_tokens.insert("agent-missing".to_string(), "token-missing".to_string());
    agent_tokens.insert("agent-wrong".to_string(), "token-wrong".to_string());

    let (server_addr, _server_state, server_tx, server_handle) =
        spawn_server_with_config(server_config_with_agent_tokens(agent_tokens)).await;
    let client = Client::new();
    let base = format!("http://{server_addr}");

    let (valid_tx, valid_handle) = spawn_agent(
        server_addr,
        valid_root,
        "agent-valid",
        Some("token-valid".to_string()),
    )
    .await;
    wait_for_agent(&client, &base, "agent-valid", None).await;

    let (missing_tx, missing_handle) =
        spawn_agent(server_addr, missing_root, "agent-missing", None).await;
    let (wrong_tx, wrong_handle) = spawn_agent(
        server_addr,
        wrong_root,
        "agent-wrong",
        Some("not-the-right-token".to_string()),
    )
    .await;

    tokio::time::sleep(Duration::from_secs(2)).await;
    assert_agent_absent(&client, &base, "agent-missing").await;
    assert_agent_absent(&client, &base, "agent-wrong").await;

    let _ = valid_tx.send(true);
    let _ = missing_tx.send(true);
    let _ = wrong_tx.send(true);
    let _ = server_tx.send(true);
    valid_handle
        .await
        .expect("valid agent join")
        .expect("valid agent ok");
    missing_handle
        .await
        .expect("missing agent join")
        .expect("missing agent ok");
    wrong_handle
        .await
        .expect("wrong agent join")
        .expect("wrong agent ok");
    server_handle
        .await
        .expect("server join")
        .expect("server ok");
}

#[tokio::test(flavor = "multi_thread", worker_threads = 4)]
async fn server_restart_invalidates_existing_jwt() {
    init_tracing();

    let client = Client::new();

    let (server_addr_a, _state_a, server_tx_a, server_handle_a) =
        spawn_server_with_config(server_config_with_web_auth("admin", "secret-password")).await;
    let base_a = format!("http://{server_addr_a}");
    let initial_login = login(&client, &base_a, "admin", "secret-password").await;

    let _ = server_tx_a.send(true);
    server_handle_a
        .await
        .expect("server a join")
        .expect("server a ok");

    let (server_addr_b, _state_b, server_tx_b, server_handle_b) =
        spawn_server_with_config(server_config_with_web_auth("admin", "secret-password")).await;
    let base_b = format!("http://{server_addr_b}");

    let old_token_me = client
        .get(format!("{base_b}/api/auth/me"))
        .bearer_auth(&initial_login.token)
        .send()
        .await
        .expect("me with old token");
    assert_eq!(old_token_me.status(), reqwest::StatusCode::UNAUTHORIZED);

    let new_login = login(&client, &base_b, "admin", "secret-password").await;
    assert_ne!(initial_login.token, new_login.token);

    let _ = server_tx_b.send(true);
    server_handle_b
        .await
        .expect("server b join")
        .expect("server b ok");
}

async fn spawn_server() -> (
    SocketAddr,
    AppState,
    watch::Sender<bool>,
    JoinHandle<std::io::Result<()>>,
) {
    spawn_server_with_config(default_server_config()).await
}

async fn spawn_server_with_config(
    mut config: ServerConfig,
) -> (
    SocketAddr,
    AppState,
    watch::Sender<bool>,
    JoinHandle<std::io::Result<()>>,
) {
    let listener = TcpListener::bind("127.0.0.1:0").await.expect("bind server");
    let addr = listener.local_addr().expect("local addr");
    config.listen_addr = addr;
    let state = AppState::new(config);
    let (tx, rx) = watch::channel(false);
    let state_for_server = state.clone();
    let handle = tokio::spawn(async move { app::serve(listener, state_for_server, rx).await });
    (addr, state, tx, handle)
}

async fn spawn_agent(
    server_addr: SocketAddr,
    root: PathBuf,
    agent_id: &str,
    agent_token: Option<String>,
) -> (
    watch::Sender<bool>,
    JoinHandle<onekey_files_common::Result<()>>,
) {
    let (tx, rx) = watch::channel(false);
    let config = AgentConfig {
        server_url: format!("ws://{server_addr}/ws/agent"),
        agent_id: agent_id.to_string(),
        agent_token,
        display_name: format!("{agent_id} display"),
        hostname: "localhost".to_string(),
        os: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        version: "0.1.0-test".to_string(),
        root_dirs: vec![root],
        heartbeat_interval: Duration::from_secs(1),
        reconnect_backoff: Duration::from_secs(1),
    };
    let handle =
        tokio::spawn(async move { AgentRuntime::new(config).run_until_shutdown(rx).await });
    (tx, handle)
}

async fn login(client: &Client, base: &str, username: &str, password: &str) -> LoginResponse {
    client
        .post(format!("{base}/api/auth/login"))
        .basic_auth(username, Some(password))
        .send()
        .await
        .expect("login request")
        .error_for_status()
        .expect("login ok")
        .json::<LoginResponse>()
        .await
        .expect("login json")
}

async fn expect_socket_close<S>(
    mut socket: tokio_tungstenite::WebSocketStream<S>,
    timeout: Duration,
) where
    S: tokio::io::AsyncRead + tokio::io::AsyncWrite + Unpin,
{
    let next = tokio::time::timeout(timeout, socket.next())
        .await
        .expect("wait socket close");
    match next {
        Some(Ok(Message::Close(_))) | None => {}
        Some(Err(_)) => {}
        other => panic!("expected websocket close, got {other:?}"),
    }
}

async fn wait_for_agent(client: &Client, base: &str, agent_id: &str, token: Option<&str>) {
    for _ in 0..50 {
        let mut request = client.get(format!("{base}/api/agents"));
        if let Some(token) = token {
            request = request.bearer_auth(token);
        }
        let response = request.send().await;
        if let Ok(response) = response {
            if let Ok(agents) = response.json::<Vec<AgentNode>>().await {
                if agents.iter().any(|agent| agent.agent_id == agent_id) {
                    return;
                }
            }
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    panic!("agent did not register in time");
}

async fn assert_agent_absent(client: &Client, base: &str, agent_id: &str) {
    let agents = client
        .get(format!("{base}/api/agents"))
        .send()
        .await
        .expect("list agents")
        .error_for_status()
        .expect("list agents ok")
        .json::<Vec<AgentNode>>()
        .await
        .expect("agents json");
    assert!(
        agents.iter().all(|agent| agent.agent_id != agent_id),
        "agent `{agent_id}` should not be registered"
    );
}

async fn wait_for_task_status(
    client: &Client,
    base: &str,
    task_id: &str,
    expected: &str,
    token: Option<&str>,
) -> serde_json::Value {
    for _ in 0..60 {
        let mut request = client.get(format!("{base}/api/tasks/{task_id}"));
        if let Some(token) = token {
            request = request.bearer_auth(token);
        }
        let response = request.send().await.expect("task status request");
        if response.status().is_success() {
            let task = response
                .json::<serde_json::Value>()
                .await
                .expect("task status json");
            if task["status"] == expected {
                return task;
            }
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    panic!("task {task_id} did not reach status {expected}");
}

fn default_server_config() -> ServerConfig {
    ServerConfig {
        listen_addr: "127.0.0.1:0".parse().expect("listen addr"),
        request_timeout: Duration::from_secs(5),
        heartbeat_timeout: Duration::from_secs(3),
        max_transfer_concurrency: 2,
        task_history_path: None,
        auth: default_auth_config(),
    }
}

fn default_auth_config() -> AuthConfig {
    AuthConfig {
        web: None,
        jwt_expires: Duration::from_secs(3600),
        agent_tokens: HashMap::new(),
    }
}

fn server_config_with_web_auth(username: &str, password: &str) -> ServerConfig {
    let mut config = default_server_config();
    config.auth.web = Some(WebAuthConfig {
        username: username.to_string(),
        password: password.to_string(),
    });
    config
}

fn server_config_with_agent_tokens(agent_tokens: HashMap<String, String>) -> ServerConfig {
    let mut config = default_server_config();
    config.auth.agent_tokens = agent_tokens;
    config
}
