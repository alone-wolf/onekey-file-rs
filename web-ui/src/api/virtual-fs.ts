import type {
  AcceptedTaskResponse,
  FileOperationResponse,
  HashRequest,
  TaskStatusPayload,
} from "@/types/api";
import type {
  VirtualFileEntry,
  VirtualFileListResponse,
  VirtualFileSearchResponse,
  VirtualPathLocation,
} from "@/types/resources";
import {
  delete as deletePathRequest,
  downloadFileResponse,
  downloadZipResponse,
  hashFile,
  listFiles,
  searchFiles,
  mkdir,
  move,
  readFileBlob,
  readFileContent,
  rename,
  unzipPath,
  uploadFile,
  zipPaths,
} from "@/api/files";
import { copyVirtualPaths as copyVirtualPathsRequest } from "@/api/resources";
import { buildVirtualPath, getVirtualPathParent } from "@/lib/virtual-path";
import { useResourcesStore } from "@/stores/resources";
import type { FileEntry } from "@/types/api";

const resources = useResourcesStore();

function requireLocation(virtualPath: string): VirtualPathLocation {
  const location = resources.resolveVirtualPath(virtualPath);
  if (!location) {
    throw new Error(`Invalid virtual path: ${virtualPath}`);
  }
  return location;
}

function mapEntry(entry: FileEntry, location: VirtualPathLocation): VirtualFileEntry {
  const root = resources.getRootById(location.root_id);
  const rootRealPath = root?.real_path || location.real_path;
  const suffix = entry.path.startsWith(rootRealPath)
    ? entry.path.slice(rootRealPath.length).replace(/^\/+/, "")
    : entry.name;
  const virtualPath = suffix
    ? buildVirtualPath(location.agent_id, location.root_alias, suffix)
    : buildVirtualPath(location.agent_id, location.root_alias);

  return {
    ...entry,
    path: virtualPath,
    virtual_path: virtualPath,
    real_path: entry.path,
    agent_id: location.agent_id,
    root_id: location.root_id,
    root_alias: location.root_alias,
  };
}

export async function listVirtualFiles(virtualPath: string): Promise<VirtualFileListResponse> {
  const location = requireLocation(virtualPath);
  const response = await listFiles(location.agent_id, location.real_path);
  const currentVirtualPath =
    resources.realPathToVirtualPath(location.agent_id, response.path) ?? location.virtual_path;
  const currentLocation = requireLocation(currentVirtualPath);

  return {
    path: currentVirtualPath,
    parent_path: getVirtualPathParent(currentVirtualPath),
    entries: response.entries.map((entry) => mapEntry(entry, currentLocation)),
    agent_time: response.agent_time,
    location: currentLocation,
  };
}

function mapEntryFromVirtualPath(entry: FileEntry, virtualPath: string): VirtualFileEntry {
  const location = requireLocation(virtualPath);
  return {
    ...entry,
    path: virtualPath,
    virtual_path: virtualPath,
    real_path: entry.path,
    agent_id: location.agent_id,
    root_id: location.root_id,
    root_alias: location.root_alias,
  };
}

export async function searchVirtualFiles(
  virtualBasePath: string,
  search: {
    recursive: boolean;
    name?: string | null;
    name_match_mode: "contains" | "exact" | "prefix" | "suffix";
    file_types: Array<"file" | "directory" | "symlink" | "other">;
    extensions: string[];
    size_min?: number | null;
    size_max?: number | null;
    modified_after?: string | number[] | null;
    modified_before?: string | number[] | null;
    include_hidden: boolean;
    case_sensitive: boolean;
    limit: number;
  },
): Promise<VirtualFileSearchResponse> {
  const location = requireLocation(virtualBasePath);
  const response = await searchFiles({
    agent_id: location.agent_id,
    base_path: location.real_path,
    ...search,
  });

  return {
    base_path: virtualBasePath,
    base_location: location,
    items: response.items.map((entry) => {
      const virtualPath = resources.realPathToVirtualPath(location.agent_id, entry.path);
      return mapEntryFromVirtualPath(entry, virtualPath ?? virtualBasePath);
    }),
    total: response.total,
    truncated: response.truncated,
    took_ms: response.took_ms,
    agent_time: response.agent_time,
  };
}

export async function readVirtualText(virtualPath: string): Promise<string> {
  const location = requireLocation(virtualPath);
  return readFileContent(location.agent_id, location.real_path);
}

export async function readVirtualBlob(
  virtualPath: string,
): Promise<{ blob: Blob; response: Response }> {
  const location = requireLocation(virtualPath);
  return readFileBlob(location.agent_id, location.real_path);
}

export async function downloadVirtualFileResponse(
  virtualPath: string,
): Promise<{ blob: Blob; response: Response }> {
  const location = requireLocation(virtualPath);
  return downloadFileResponse(location.agent_id, location.real_path);
}

export async function downloadVirtualSelectionAsZipResponse(
  sourceVirtualPaths: string[],
  downloadName: string,
): Promise<{ blob: Blob; response: Response }> {
  if (sourceVirtualPaths.length === 0) {
    throw new Error("No source paths selected");
  }

  const sourceLocations = sourceVirtualPaths.map((virtualPath) => requireLocation(virtualPath));
  const agentId = sourceLocations[0]?.agent_id;
  if (!agentId) {
    throw new Error("Unable to resolve selected items");
  }
  if (sourceLocations.some((location) => location.agent_id !== agentId)) {
    throw new Error("Download as Zip currently requires all source paths on the same agent");
  }

  return downloadZipResponse(agentId, {
    source_paths: sourceLocations.map((location) => location.real_path),
    download_name: downloadName,
  });
}

export async function mkdirVirtualPath(virtualPath: string): Promise<FileOperationResponse> {
  const location = requireLocation(virtualPath);
  return mkdir(location.agent_id, { path: location.real_path });
}

export async function renameVirtualPath(
  virtualPath: string,
  newName: string,
): Promise<FileOperationResponse> {
  const location = requireLocation(virtualPath);
  return rename(location.agent_id, {
    path: location.real_path,
    new_name: newName,
    overwrite: true,
  });
}

export async function moveVirtualPath(
  sourceVirtualPath: string,
  targetVirtualPath: string,
): Promise<FileOperationResponse | AcceptedTaskResponse> {
  const source = requireLocation(sourceVirtualPath);
  const target = requireLocation(targetVirtualPath);
  if (source.agent_id !== target.agent_id) {
    return copyVirtualPathsRequest({
      source_virtual_paths: [sourceVirtualPath],
      target_virtual_path: targetVirtualPath,
      overwrite: false,
      conflict_policy: "rename",
    });
  }

  return move(source.agent_id, {
    src_path: source.real_path,
    dst_path: target.real_path,
    overwrite: true,
  });
}

export async function deleteVirtualPath(
  virtualPath: string,
  recursive: boolean,
): Promise<FileOperationResponse> {
  const location = requireLocation(virtualPath);
  return deletePathRequest(location.agent_id, {
    path: location.real_path,
    recursive,
  });
}

export async function hashVirtualPath(
  virtualPath: string,
  body: Omit<HashRequest, "path">,
): Promise<AcceptedTaskResponse> {
  const location = requireLocation(virtualPath);
  return hashFile(location.agent_id, {
    ...body,
    path: location.real_path,
  });
}

export async function zipVirtualPaths(
  sourceVirtualPaths: string[],
  targetVirtualPath: string,
): Promise<AcceptedTaskResponse> {
  const target = requireLocation(targetVirtualPath);
  const sourceLocations = sourceVirtualPaths.map((virtualPath) => requireLocation(virtualPath));
  if (sourceLocations.some((location) => location.agent_id !== target.agent_id)) {
    throw new Error("Zip currently requires all source paths on the same agent");
  }

  return zipPaths(target.agent_id, {
    task_id: "",
    source_paths: sourceLocations.map((location) => location.real_path),
    target_path: target.real_path,
    overwrite: true,
  });
}

export async function unzipVirtualPath(
  archiveVirtualPath: string,
  targetVirtualPath: string,
): Promise<AcceptedTaskResponse> {
  const archive = requireLocation(archiveVirtualPath);
  const target = requireLocation(targetVirtualPath);
  if (archive.agent_id !== target.agent_id) {
    throw new Error("Unzip currently requires archive and target on the same agent");
  }

  return unzipPath(target.agent_id, {
    task_id: "",
    archive_path: archive.real_path,
    target_dir: target.real_path,
    overwrite: true,
  });
}

export async function uploadVirtualFile(
  targetVirtualPath: string,
  file: File,
): Promise<TaskStatusPayload> {
  const target = requireLocation(targetVirtualPath);
  return uploadFile(target.agent_id, target.real_path, file);
}

export async function copyVirtualPaths(
  sourceVirtualPaths: string[],
  targetVirtualPath: string,
): Promise<AcceptedTaskResponse> {
  return copyVirtualPathsRequest({
    source_virtual_paths: sourceVirtualPaths,
    target_virtual_path: targetVirtualPath,
    overwrite: false,
    conflict_policy: "rename",
  });
}
