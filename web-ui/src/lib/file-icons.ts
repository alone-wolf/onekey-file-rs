import type { FileEntry } from "@/types/api";

export type FileIconName =
  | "folder"
  | "file"
  | "code"
  | "text"
  | "archive"
  | "image"
  | "audio"
  | "video"
  | "document";

const CODE_FILE_EXTENSIONS = new Set([
  "rs",
  "js",
  "mjs",
  "cjs",
  "ts",
  "tsx",
  "jsx",
  "py",
  "go",
  "java",
  "kt",
  "c",
  "cc",
  "cpp",
  "h",
  "hpp",
  "php",
  "rb",
  "swift",
  "scala",
  "sh",
  "bash",
  "zsh",
  "ps1",
]);

const TEXT_FILE_EXTENSIONS = new Set([
  "txt",
  "md",
  "log",
  "json",
  "jsonc",
  "yaml",
  "yml",
  "xml",
  "ini",
  "conf",
  "cfg",
  "env",
  "properties",
  "csv",
]);

const ARCHIVE_FILE_EXTENSIONS = new Set(["zip", "tar", "gz", "tgz", "bz2", "xz", "7z", "rar"]);
const IMAGE_FILE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "gif", "bmp", "webp", "svg"]);
const AUDIO_FILE_EXTENSIONS = new Set(["mp3", "wav", "flac", "aac", "m4a", "ogg"]);
const VIDEO_FILE_EXTENSIONS = new Set(["mp4", "mov", "mkv", "avi", "webm"]);
const DOCUMENT_FILE_EXTENSIONS = new Set([
  "pdf",
  "doc",
  "docx",
  "ppt",
  "pptx",
  "xls",
  "xlsx",
  "odt",
  "ods",
  "odp",
]);

function fileExtension(name: string): string {
  const parts = String(name).trim().toLowerCase().split(".");
  return parts.length > 1 ? parts.at(-1) || "" : "";
}

export function resolveFileIcon(entry: Pick<FileEntry, "file_type" | "name">): FileIconName {
  if (entry.file_type === "directory") {
    return "folder";
  }

  const extension = fileExtension(entry.name);
  if (!extension) {
    return "file";
  }

  if (CODE_FILE_EXTENSIONS.has(extension)) {
    return "code";
  }

  if (TEXT_FILE_EXTENSIONS.has(extension)) {
    return "text";
  }

  if (ARCHIVE_FILE_EXTENSIONS.has(extension)) {
    return "archive";
  }

  if (IMAGE_FILE_EXTENSIONS.has(extension)) {
    return "image";
  }

  if (AUDIO_FILE_EXTENSIONS.has(extension)) {
    return "audio";
  }

  if (VIDEO_FILE_EXTENSIONS.has(extension)) {
    return "video";
  }

  if (DOCUMENT_FILE_EXTENSIONS.has(extension)) {
    return "document";
  }

  return "file";
}
