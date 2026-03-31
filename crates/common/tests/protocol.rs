use onekey_files_common::{
    kinds, Endpoint, Envelope, ErrorCode, FileEntry, FileEntryType, FileListResponse,
};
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
    assert_eq!(serde_json::to_string(&ErrorCode::AgentOffline).unwrap(), "\"AGENT_OFFLINE\"");
}
