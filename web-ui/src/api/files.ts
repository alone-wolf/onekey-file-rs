import type {
  AcceptedTaskResponse,
  DeleteRequest,
  DownloadZipRequest,
  FileListResponse,
  FileOperationResponse,
  FileSearchApiRequest,
  FileSearchResponse,
  FileStatResponse,
  HashRequest,
  MkdirRequest,
  MoveRequest,
  RenameRequest,
  TaskStatusPayload,
  UnzipRequest,
  ZipRequest,
} from "@/types/api";
import { jsonRequestOptions, requestBlob, requestJson, requestRaw } from "./http";

function withPath(path: string): string {
  return `path=${encodeURIComponent(path)}`;
}

export async function listFiles(agentId: string, path: string): Promise<FileListResponse> {
  return requestJson<FileListResponse>(`/api/agents/${agentId}/files?${withPath(path)}`);
}

export async function statFile(agentId: string, path: string): Promise<FileStatResponse> {
  return requestJson<FileStatResponse>(`/api/agents/${agentId}/file/stat?${withPath(path)}`);
}

export async function searchFiles(body: FileSearchApiRequest): Promise<FileSearchResponse> {
  return requestJson<FileSearchResponse>(`/api/files/search`, jsonRequestOptions(body, { method: "POST" }));
}

export async function readFileContent(agentId: string, path: string): Promise<string> {
  const response = await requestRaw(`/api/agents/${agentId}/file/content?${withPath(path)}`);
  return response.text();
}

export async function mkdir(agentId: string, body: MkdirRequest): Promise<FileOperationResponse> {
  return requestJson<FileOperationResponse>(
    `/api/agents/${agentId}/file/mkdir`,
    jsonRequestOptions(body, { method: "POST" }),
  );
}

export async function rename(
  agentId: string,
  body: RenameRequest,
): Promise<FileOperationResponse> {
  return requestJson<FileOperationResponse>(
    `/api/agents/${agentId}/file/rename`,
    jsonRequestOptions(body, { method: "POST" }),
  );
}

export async function move(agentId: string, body: MoveRequest): Promise<FileOperationResponse> {
  return requestJson<FileOperationResponse>(
    `/api/agents/${agentId}/file/move`,
    jsonRequestOptions(body, { method: "POST" }),
  );
}

export async function remove(agentId: string, body: DeleteRequest): Promise<FileOperationResponse> {
  return requestJson<FileOperationResponse>(
    `/api/agents/${agentId}/file/delete`,
    jsonRequestOptions(body, { method: "POST" }),
  );
}

export { remove as delete };

export async function hashFile(
  agentId: string,
  body: HashRequest,
): Promise<AcceptedTaskResponse> {
  return requestJson<AcceptedTaskResponse>(
    `/api/agents/${agentId}/file/hash`,
    jsonRequestOptions(body, { method: "POST" }),
  );
}

export async function downloadFile(agentId: string, path: string): Promise<Blob> {
  const result = await requestBlob(`/api/agents/${agentId}/file/download?${withPath(path)}`);
  return result.blob;
}

export async function downloadFileResponse(
  agentId: string,
  path: string,
): Promise<{ blob: Blob; response: Response }> {
  return requestBlob(`/api/agents/${agentId}/file/download?${withPath(path)}`);
}

export async function downloadZipResponse(
  agentId: string,
  body: DownloadZipRequest,
): Promise<{ blob: Blob; response: Response }> {
  return requestBlob(
    `/api/agents/${agentId}/file/download-zip`,
    jsonRequestOptions(body, { method: "POST" }),
  );
}

export async function readFileBlob(
  agentId: string,
  path: string,
): Promise<{ blob: Blob; response: Response }> {
  return requestBlob(`/api/agents/${agentId}/file/content?${withPath(path)}`);
}

export async function uploadFile(
  agentId: string,
  path: string,
  file: File,
): Promise<TaskStatusPayload> {
  return requestJson<TaskStatusPayload>(`/api/agents/${agentId}/file/upload?${withPath(path)}`, {
    method: "POST",
    headers: {
      "Content-Type": file.type || "application/octet-stream",
      "X-File-Name": encodeURIComponent(file.name),
    },
    body: file,
  });
}

export async function zipPaths(
  agentId: string,
  body: ZipRequest,
): Promise<AcceptedTaskResponse> {
  return requestJson<AcceptedTaskResponse>(
    `/api/agents/${agentId}/file/zip`,
    jsonRequestOptions(body, { method: "POST" }),
  );
}

export async function unzipPath(
  agentId: string,
  body: UnzipRequest,
): Promise<AcceptedTaskResponse> {
  return requestJson<AcceptedTaskResponse>(
    `/api/agents/${agentId}/file/unzip`,
    jsonRequestOptions(body, { method: "POST" }),
  );
}
