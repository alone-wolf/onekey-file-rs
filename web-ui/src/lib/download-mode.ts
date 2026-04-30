import type { VirtualFileEntry } from "@/types/resources";

export type UnifiedDownloadMode = "file" | "zip" | "disabled";

export interface UnifiedDownloadState {
  mode: UnifiedDownloadMode;
  enabled: boolean;
  tooltip: string;
}

export function resolveUnifiedDownloadState(
  entries: VirtualFileEntry[],
  capabilities: string[],
): UnifiedDownloadState {
  if (entries.length === 0) {
    return {
      mode: "disabled",
      enabled: false,
      tooltip: "Select a file or folder to download",
    };
  }

  const supportsDownload = capabilities.includes("download");
  const supportsDownloadZip = capabilities.includes("download_zip");

  if (entries.length === 1 && entries[0]?.file_type !== "directory") {
    if (supportsDownload) {
      return {
        mode: "file",
        enabled: true,
        tooltip: "Download selected file",
      };
    }
    return {
      mode: "disabled",
      enabled: false,
      tooltip: "Direct file download is not available for this location",
    };
  }

  if (supportsDownloadZip) {
    return {
      mode: "zip",
      enabled: true,
      tooltip:
        entries.length === 1
          ? "Download selected folder as zip"
          : "Download selected items as zip",
    };
  }

  return {
    mode: "disabled",
    enabled: false,
    tooltip: "Zip download is not available for this selection",
  };
}
