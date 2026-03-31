use std::{
    net::SocketAddr,
    path::PathBuf,
    sync::Once,
    time::Duration,
};

use onekey_files_agent::{config::AgentConfig, runtime::AgentRuntime};
use onekey_files_common::{AgentNode, ErrorCode};
use onekey_files_server::{
    app,
    config::ServerConfig,
    event::AcceptedTaskResponse,
    state::AppState,
};
use reqwest::Client;
use tempfile::tempdir;
use tokio::{net::TcpListener, sync::watch, task::JoinHandle};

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

    let (server_addr, server_tx, server_handle) = spawn_server().await;
    let (agent_tx, agent_handle) = spawn_agent(server_addr, root.clone()).await;
    let client = Client::new();
    let base = format!("http://{server_addr}");

    wait_for_agent(&client, &base, "agent-e2e-01").await;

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
    assert!(list["entries"]
        .as_array()
        .expect("entries")
        .iter()
        .any(|entry| entry["name"] == "hello.txt"));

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
    wait_for_task_status(&client, &base, &zip_response.task_id, "completed").await;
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
    wait_for_task_status(&client, &base, &unzip_response.task_id, "completed").await;
    assert!(root.join("unzipped/created/hello-moved.txt").exists());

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
    assert!(homepage.contains("Directory Tree"));
    assert!(homepage.contains("Tasks"));

    let js = client
        .get(format!("{base}/app.js"))
        .send()
        .await
        .expect("app.js")
        .error_for_status()
        .expect("app.js ok")
        .text()
        .await
        .expect("js text");
    assert!(js.contains("loadAgents"));
    assert!(js.contains("openPreview"));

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
    let invalid_json = invalid.json::<serde_json::Value>().await.expect("invalid json");
    assert_eq!(invalid_json["code"], serde_json::json!(ErrorCode::InvalidPath));

    let _ = agent_tx.send(true);
    let _ = server_tx.send(true);
    agent_handle.await.expect("agent join").expect("agent ok");
    server_handle.await.expect("server join").expect("server ok");
}

async fn spawn_server() -> (SocketAddr, watch::Sender<bool>, JoinHandle<std::io::Result<()>>) {
    let listener = TcpListener::bind("127.0.0.1:0").await.expect("bind server");
    let addr = listener.local_addr().expect("local addr");
    let (tx, rx) = watch::channel(false);
    let config = ServerConfig {
        listen_addr: addr,
        request_timeout: Duration::from_secs(5),
        heartbeat_timeout: Duration::from_secs(3),
        max_transfer_concurrency: 2,
    };
    let state = AppState::new(config);
    let handle = tokio::spawn(async move { app::serve(listener, state, rx).await });
    (addr, tx, handle)
}

async fn spawn_agent(
    server_addr: SocketAddr,
    root: PathBuf,
) -> (
    watch::Sender<bool>,
    JoinHandle<onekey_files_common::Result<()>>,
) {
    let (tx, rx) = watch::channel(false);
    let config = AgentConfig {
        server_url: format!("ws://{server_addr}/ws/agent"),
        agent_id: "agent-e2e-01".to_string(),
        display_name: "E2E Agent".to_string(),
        hostname: "localhost".to_string(),
        os: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        version: "0.1.0-test".to_string(),
        root_dirs: vec![root],
        heartbeat_interval: Duration::from_secs(1),
        reconnect_backoff: Duration::from_secs(1),
    };
    let handle = tokio::spawn(async move { AgentRuntime::new(config).run_until_shutdown(rx).await });
    (tx, handle)
}

async fn wait_for_agent(client: &Client, base: &str, agent_id: &str) {
    for _ in 0..50 {
        let response = client.get(format!("{base}/api/agents")).send().await;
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

async fn wait_for_task_status(client: &Client, base: &str, task_id: &str, expected: &str) {
    for _ in 0..60 {
        let response = client
            .get(format!("{base}/api/tasks/{task_id}"))
            .send()
            .await
            .expect("task status request");
        if response.status().is_success() {
            let task = response
                .json::<serde_json::Value>()
                .await
                .expect("task status json");
            if task["status"] == expected {
                return;
            }
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    panic!("task {task_id} did not reach status {expected}");
}
