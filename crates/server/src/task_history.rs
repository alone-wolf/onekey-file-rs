use std::{
    collections::HashMap,
    fs::{self, OpenOptions},
    io::{self, BufRead, BufReader, BufWriter, Write},
    path::{Path, PathBuf},
    sync::mpsc,
    thread,
};

use onekey_files_common::TaskSummary;
use serde::{Deserialize, Serialize};
use tracing::{error, warn};

pub const TASK_HISTORY_RECORD_TYPE_SNAPSHOT: &str = "task_snapshot";

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct TaskHistoryRecord {
    pub record_type: String,
    pub task: TaskSummary,
}

impl TaskHistoryRecord {
    pub fn from_task(task: TaskSummary) -> Self {
        Self {
            record_type: TASK_HISTORY_RECORD_TYPE_SNAPSHOT.to_string(),
            task,
        }
    }
}

pub fn ensure_history_parent_dir(path: &Path) -> io::Result<()> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    Ok(())
}

pub fn spawn_task_history_writer(path: PathBuf) -> io::Result<mpsc::Sender<TaskSummary>> {
    ensure_history_parent_dir(&path)?;
    let file = OpenOptions::new().create(true).append(true).open(&path)?;
    let (tx, rx) = mpsc::channel::<TaskSummary>();

    thread::Builder::new()
        .name("task-history-writer".to_string())
        .spawn(move || {
            let mut writer = BufWriter::new(file);
            while let Ok(task) = rx.recv() {
                let record = TaskHistoryRecord::from_task(task);
                match serde_json::to_writer(&mut writer, &record) {
                    Ok(_) => {
                        if let Err(error) = writer.write_all(b"\n").and_then(|_| writer.flush()) {
                            error!(error = %error, path = %path.display(), "failed to append task history");
                            break;
                        }
                    }
                    Err(error) => {
                        error!(error = %error, path = %path.display(), "failed to serialize task history");
                    }
                }
            }
        })
        .map_err(|error| io::Error::new(io::ErrorKind::Other, error.to_string()))?;

    Ok(tx)
}

pub fn load_task_history(path: &Path) -> io::Result<Vec<TaskHistoryRecord>> {
    let file = match fs::File::open(path) {
        Ok(file) => file,
        Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(Vec::new()),
        Err(error) => return Err(error),
    };

    let reader = BufReader::new(file);
    let mut records = Vec::new();

    for (line_no, line) in reader.lines().enumerate() {
        let line = match line {
            Ok(line) => line,
            Err(error) => {
                warn!(
                    error = %error,
                    path = %path.display(),
                    line_no = line_no + 1,
                    "failed to read task history line"
                );
                continue;
            }
        };
        if line.trim().is_empty() {
            continue;
        }

        match serde_json::from_str::<TaskHistoryRecord>(&line) {
            Ok(record) if record.record_type == TASK_HISTORY_RECORD_TYPE_SNAPSHOT => {
                records.push(record)
            }
            Ok(record) => {
                warn!(
                    path = %path.display(),
                    line_no = line_no + 1,
                    record_type = %record.record_type,
                    "skipping unknown task history record type"
                );
            }
            Err(error) => {
                warn!(
                    error = %error,
                    path = %path.display(),
                    line_no = line_no + 1,
                    "skipping invalid task history record"
                );
            }
        }
    }

    Ok(records)
}

pub fn load_task_history_map(path: &Path) -> io::Result<HashMap<String, TaskSummary>> {
    let mut tasks = HashMap::new();
    for record in load_task_history(path)? {
        tasks.insert(record.task.task_id.clone(), record.task);
    }
    Ok(tasks)
}

#[cfg(test)]
mod tests {
    use std::{fs, thread, time::Duration};

    use serde_json::json;
    use tempfile::tempdir;
    use time::OffsetDateTime;

    use super::{
        TASK_HISTORY_RECORD_TYPE_SNAPSHOT, TaskHistoryRecord, load_task_history,
        load_task_history_map, spawn_task_history_writer,
    };

    fn sample_task(
        task_id: &str,
        status: &str,
        result: Option<serde_json::Value>,
        updated_at: i64,
    ) -> onekey_files_common::TaskSummary {
        onekey_files_common::TaskSummary {
            task_id: task_id.to_string(),
            agent_id: "agent-1".to_string(),
            kind: "hash.compute".to_string(),
            status: status.to_string(),
            path: Some("/tmp/file.bin".to_string()),
            message: None,
            source_agent_id: None,
            target_agent_id: None,
            source_virtual_paths: None,
            target_virtual_path: None,
            result,
            updated_at: OffsetDateTime::from_unix_timestamp(updated_at).unwrap(),
        }
    }

    #[test]
    fn load_task_history_map_uses_last_snapshot_and_preserves_result() {
        let dir = tempdir().unwrap();
        let path = dir.path().join("task-history.jsonl");
        let older = TaskHistoryRecord::from_task(sample_task("task-1", "running", None, 1));
        let newer = TaskHistoryRecord::from_task(sample_task(
            "task-1",
            "completed",
            Some(json!({"sha256": "abc123"})),
            2,
        ));
        let another = TaskHistoryRecord::from_task(sample_task("task-2", "accepted", None, 3));

        fs::write(
            &path,
            format!(
                "{}\n{}\n{}\n",
                serde_json::to_string(&older).unwrap(),
                serde_json::to_string(&another).unwrap(),
                serde_json::to_string(&newer).unwrap(),
            ),
        )
        .unwrap();

        let tasks = load_task_history_map(&path).unwrap();
        assert_eq!(tasks.len(), 2);
        assert_eq!(tasks.get("task-1").unwrap().status, "completed");
        assert_eq!(
            tasks.get("task-1").unwrap().result,
            Some(json!({"sha256": "abc123"}))
        );
        assert_eq!(tasks.get("task-2").unwrap().status, "accepted");
    }

    #[test]
    fn load_task_history_skips_invalid_and_unknown_records() {
        let dir = tempdir().unwrap();
        let path = dir.path().join("task-history.jsonl");
        let valid = TaskHistoryRecord::from_task(sample_task("task-1", "accepted", None, 1));
        let unknown = json!({
            "record_type": "unknown",
            "task": sample_task("task-2", "completed", None, 2),
        });

        fs::write(
            &path,
            format!(
                "{}\n{}\n{}\n",
                serde_json::to_string(&valid).unwrap(),
                "{not-json",
                serde_json::to_string(&unknown).unwrap(),
            ),
        )
        .unwrap();

        let records = load_task_history(&path).unwrap();
        assert_eq!(records.len(), 1);
        assert_eq!(records[0].record_type, TASK_HISTORY_RECORD_TYPE_SNAPSHOT);
        assert_eq!(records[0].task.task_id, "task-1");
    }

    #[test]
    fn spawn_task_history_writer_appends_snapshots() {
        let dir = tempdir().unwrap();
        let path = dir.path().join("task-history.jsonl");
        let sender = spawn_task_history_writer(path.clone()).unwrap();

        sender
            .send(sample_task("task-1", "accepted", None, 1))
            .unwrap();
        sender
            .send(sample_task(
                "task-1",
                "completed",
                Some(json!({"sha256": "final"})),
                2,
            ))
            .unwrap();
        drop(sender);

        let mut records = Vec::new();
        for _ in 0..20 {
            records = load_task_history(&path).unwrap();
            if records.len() == 2 {
                break;
            }
            thread::sleep(Duration::from_millis(25));
        }

        assert_eq!(records.len(), 2);
        assert_eq!(records[0].task.status, "accepted");
        assert_eq!(records[1].task.status, "completed");
        assert_eq!(records[1].task.result, Some(json!({"sha256": "final"})));
    }
}
