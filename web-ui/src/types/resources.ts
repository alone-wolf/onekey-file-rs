import type { FileEntry, IsoDateTime, ManagedRoot } from "./api";

export interface VirtualPathLocation {
  agent_id: string;
  root_id: string;
  root_alias: string;
  root_display_name: string;
  real_path: string;
  relative_path: string;
  virtual_path: string;
  readonly: boolean;
  capabilities: string[];
}

export interface VirtualFileEntry extends FileEntry {
  real_path: string;
  virtual_path: string;
  agent_id: string;
  root_id: string;
  root_alias: string;
}

export interface VirtualFileListResponse {
  path: string;
  parent_path: string | null;
  entries: VirtualFileEntry[];
  agent_time: IsoDateTime;
  location: VirtualPathLocation;
}

export interface VirtualFileSearchResponse {
  base_path: string;
  base_location: VirtualPathLocation;
  items: VirtualFileEntry[];
  total: number;
  truncated: boolean;
  took_ms: number;
  agent_time: IsoDateTime;
}

export interface ResourceTreeNode {
  kind: "agent" | "managed_root" | "directory";
  id: string;
  label: string;
  path: string;
  agent_id: string;
  root_id?: string;
  readonly?: boolean;
  online?: boolean;
  disabled?: boolean;
  meta?: string;
}

export type ManagedRootMap = Record<string, ManagedRoot>;

export type VirtualNavigationKind = "home" | "agent" | "root" | "directory" | "invalid";

export interface FilesHomeItem {
  kind: "agent" | "managed_root";
  id: string;
  label: string;
  path: string;
  description: string;
  meta?: string;
  agent_id: string;
  root_id?: string;
  online?: boolean;
  readonly?: boolean;
  disabled?: boolean;
}
