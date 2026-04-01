use onekey_files_common::{
    Endpoint, Envelope, ErrorCode, FileEntry, FileEntryType, FileListResponse, TaskStatusPayload,
    TaskStatusValue, kinds,
};
use serde_json::json;
use time::OffsetDateTime;
use uuid::Uuid;

#[test]
fn envelope_round_trip_and_error_code_shape() {
    let payload = FileListResponse {
        path: "/tmp".to_string(),
        parent_path: Some("/".to_string()),
        entries: vec![FileEntry {
            path: "/tmp/demo.txt".to_string(),
            name: "demo.txt".to_string(),
            file_type: FileEntryType::File,
            size: 4,
            modified_at: Some(OffsetDateTime::now_utc()),
            readonly: false,
        }],
        agent_time: OffsetDateTime::now_utc(),
    };
    let request_id = Uuid::new_v4();
    let envelope = Envelope::request(
        Endpoint::Server,
        Endpoint::Agent,
        request_id,
        kinds::FILE_LIST_RESPONSE,
        &payload,
    );

    let decoded: FileListResponse = envelope.decode().expect("decode payload");
    assert_eq!(decoded.path, payload.path);
    assert_eq!(decoded.entries.len(), 1);
    assert_eq!(
        serde_json::to_string(&ErrorCode::AgentOffline).unwrap(),
        "\"AGENT_OFFLINE\""
    );
}

#[test]
fn task_status_payload_round_trip_preserves_optional_result() {
    let payload = TaskStatusPayload {
        task_id: "task-1".to_string(),
        kind: kinds::FILE_HASH_REQUEST.to_string(),
        status: TaskStatusValue::Completed,
        path: Some("/tmp/demo.txt".to_string()),
        message: Some("hash completed".to_string()),
        error: None,
        result: Some(json!({
            "algorithm": "sha256",
            "digest": "abc123"
        })),
        updated_at: OffsetDateTime::now_utc(),
    };

    let envelope = Envelope::new(
        Endpoint::Agent,
        Endpoint::Server,
        kinds::TASK_STATUS,
        &payload,
    );
    let decoded: TaskStatusPayload = envelope.decode().expect("decode task status");

    assert_eq!(decoded.task_id, payload.task_id);
    assert_eq!(decoded.status, TaskStatusValue::Completed);
    assert_eq!(decoded.result, payload.result);
}
