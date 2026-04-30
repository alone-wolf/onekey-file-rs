import { describe, expect, it } from "vitest";
import type { VirtualFileEntry } from "@/types/resources";
import { resolveUnifiedDownloadState } from "./download-mode";

function entry(overrides: Partial<VirtualFileEntry>): VirtualFileEntry {
  return {
    path: "/agents/a/root/file",
    name: "file.txt",
    file_type: "file",
    size: 1,
    modified_at: null,
    readonly: false,
    real_path: "/tmp/file",
    virtual_path: "/agents/a/root/file",
    agent_id: "a",
    root_id: "root",
    root_alias: "root",
    ...overrides,
  };
}

describe("resolveUnifiedDownloadState", () => {
  it("disables download when nothing is selected", () => {
    expect(resolveUnifiedDownloadState([], ["download"])).toEqual({
      mode: "disabled",
      enabled: false,
      tooltip: "Select a file or folder to download",
    });
  });

  it("routes a single file to direct download", () => {
    expect(resolveUnifiedDownloadState([entry({})], ["download", "download_zip"])).toEqual({
      mode: "file",
      enabled: true,
      tooltip: "Download selected file",
    });
  });

  it("routes a single folder to zip download", () => {
    expect(
      resolveUnifiedDownloadState(
        [entry({ name: "docs", file_type: "directory" })],
        ["download_zip"],
      ),
    ).toEqual({
      mode: "zip",
      enabled: true,
      tooltip: "Download selected folder as zip",
    });
  });

  it("routes multi-select to zip download", () => {
    expect(
      resolveUnifiedDownloadState(
        [entry({ name: "a.txt" }), entry({ name: "docs", file_type: "directory" })],
        ["download_zip"],
      ),
    ).toEqual({
      mode: "zip",
      enabled: true,
      tooltip: "Download selected items as zip",
    });
  });

  it("disables single file download when direct download capability is missing", () => {
    expect(resolveUnifiedDownloadState([entry({})], ["download_zip"])).toEqual({
      mode: "disabled",
      enabled: false,
      tooltip: "Direct file download is not available for this location",
    });
  });

  it("disables zip download when zip capability is missing", () => {
    expect(
      resolveUnifiedDownloadState(
        [entry({ name: "docs", file_type: "directory" })],
        ["download"],
      ),
    ).toEqual({
      mode: "disabled",
      enabled: false,
      tooltip: "Zip download is not available for this selection",
    });
  });
});
