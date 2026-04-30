export type IsoDateTime = string | number[];

export type ErrorCode =
  | "AGENT_OFFLINE"
  | "UNAUTHORIZED"
  | "INVALID_TOKEN"
  | "TOKEN_EXPIRED"
  | "AGENT_UNAUTHORIZED"
  | "INVALID_CONFIGURATION"
  | "INVALID_PATH"
  | "ROOT_NOT_FOUND"
  | "VIRTUAL_PATH_INVALID"
  | "VIRTUAL_PATH_OUT_OF_SCOPE"
  | "FILE_NOT_FOUND"
  | "PERMISSION_DENIED"
  | "ALREADY_EXISTS"
  | "NOT_A_DIRECTORY"
  | "NOT_A_FILE"
  | "TRANSFER_ABORTED"
  | "UNSUPPORTED_OPERATION"
  | "INVALID_REQUEST"
  | "TIMEOUT"
  | "INTERNAL_ERROR";

export interface ApiError {
  code: ErrorCode;
  message: string;
  request_id: string | null;
  task_id: string | null;
}

export type AgentStatus = "online" | "offline";
export type FileEntryType = "file" | "directory" | "symlink" | "other";
export type FileNameMatchMode = "contains" | "exact" | "prefix" | "suffix";
export type TransferDirection = "upload" | "download";
export type TaskStatusValue = "accepted" | "running" | "completed" | "failed" | "cancelled";

export interface CurrentUser {
  username: string;
}

export interface AppConfigResponse {
  auth: {
    session_expires_in: number;
  };
}

export interface LoginResponse {
  token: string;
  token_type: string;
  expires_in: number;
  user: CurrentUser;
}

export interface EventAuthMessage {
  type: string;
  token: string;
}

export interface AgentNode {
  agent_id: string;
  display_name: string;
  hostname: string;
  os: string;
  arch: string;
  version: string;
  status: AgentStatus;
  last_seen_at: IsoDateTime;
  capabilities: string[];
  root_dirs: string[];
}

export interface ManagedRoot {
  root_id: string;
  agent_id: string;
  alias: string;
  display_name: string;
  real_path: string;
  virtual_path_prefix: string;
  readonly: boolean;
  visible: boolean;
  capabilities: string[];
}

export interface FileEntry {
  path: string;
  name: string;
  file_type: FileEntryType;
  size: number;
  modified_at: IsoDateTime | null;
  readonly: boolean;
}

export interface FileListResponse {
  path: string;
  parent_path: string | null;
  entries: FileEntry[];
  agent_time: IsoDateTime;
}

export interface FileStatResponse {
  entry: FileEntry;
}

export interface FileSearchRequest {
  base_path: string;
  recursive: boolean;
  name?: string | null;
  name_match_mode: FileNameMatchMode;
  file_types: FileEntryType[];
  extensions: string[];
  size_min?: number | null;
  size_max?: number | null;
  modified_after?: IsoDateTime | null;
  modified_before?: IsoDateTime | null;
  include_hidden: boolean;
  case_sensitive: boolean;
  limit: number;
}

export interface FileSearchApiRequest extends FileSearchRequest {
  agent_id: string;
}

export interface FileSearchResponse {
  base_path: string;
  items: FileEntry[];
  total: number;
  truncated: boolean;
  took_ms: number;
  agent_time: IsoDateTime;
}

export interface FileOperationResponse {
  path: string | null;
  message: string;
}

export interface HashResponse {
  path: string;
  algorithm: string;
  digest: string;
  size: number;
}

export interface TaskSummary {
  task_id: string;
  agent_id: string;
  kind: string;
  status: string;
  path: string | null;
  message: string | null;
  source_agent_id?: string | null;
  target_agent_id?: string | null;
  source_virtual_paths?: string[] | null;
  target_virtual_path?: string | null;
  result?: unknown;
  updated_at: IsoDateTime;
}

export interface TaskStatusPayload {
  task_id: string;
  kind: string;
  status: TaskStatusValue;
  path: string | null;
  message: string | null;
  error: ApiError | null;
  result?: unknown;
  updated_at: IsoDateTime;
}

export interface TaskErrorPayload {
  task_id: string | null;
  error: ApiError;
}

export interface TransferProgressPayload {
  task_id: string;
  transfer_id: string;
  bytes_done: number;
  bytes_total: number | null;
  updated_at: IsoDateTime;
}

export interface DownloadAcceptResponse {
  task_id: string;
  transfer_id: string;
  file_name: string;
  size: number;
}

export interface StreamingZipDownloadAcceptResponse {
  task_id: string;
  transfer_id: string;
  file_name: string;
  size?: number | null;
}

export interface TaskListResponse {
  tasks: TaskSummary[];
}

export interface AcceptedTaskResponse {
  task_id: string;
  status: string;
}

export interface ServerEvent<TPayload = unknown> {
  kind: string;
  payload: TPayload;
  emitted_at: IsoDateTime;
}

export interface MkdirRequest {
  path: string;
}

export interface DownloadZipRequest {
  source_paths: string[];
  download_name: string;
}

export interface RenameRequest {
  path: string;
  new_name: string;
  overwrite: boolean;
}

export interface MoveRequest {
  src_path: string;
  dst_path: string;
  overwrite: boolean;
}

export interface DeleteRequest {
  path: string;
  recursive: boolean;
}

export interface HashRequest {
  task_id?: string;
  path: string;
  algorithm: string;
}

export interface ZipRequest {
  task_id: string;
  source_paths: string[];
  target_path: string;
  overwrite: boolean;
}

export interface UnzipRequest {
  task_id: string;
  archive_path: string;
  target_dir: string;
  overwrite: boolean;
}

export interface CopyVirtualPathsRequest {
  source_virtual_paths: string[];
  target_virtual_path: string;
  overwrite: boolean;
  conflict_policy?: string | null;
}
