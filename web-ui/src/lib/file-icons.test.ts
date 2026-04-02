import { describe, expect, it } from "vitest";
import { resolveFileIcon } from "./file-icons";

describe("resolveFileIcon", () => {
  it("prefers folder for directories", () => {
    expect(resolveFileIcon({ file_type: "directory", name: "src" })).toBe("folder");
  });

  it("falls back to file for unknown or extensionless files", () => {
    expect(resolveFileIcon({ file_type: "file", name: "LICENSE" })).toBe("file");
    expect(resolveFileIcon({ file_type: "file", name: "archive.custom" })).toBe("file");
  });

  it("normalizes extension case before classification", () => {
    expect(resolveFileIcon({ file_type: "file", name: "main.RS" })).toBe("code");
    expect(resolveFileIcon({ file_type: "file", name: "photo.PNG" })).toBe("image");
  });

  it("classifies known file categories", () => {
    expect(resolveFileIcon({ file_type: "file", name: "notes.md" })).toBe("text");
    expect(resolveFileIcon({ file_type: "file", name: "bundle.zip" })).toBe("archive");
    expect(resolveFileIcon({ file_type: "file", name: "song.mp3" })).toBe("audio");
    expect(resolveFileIcon({ file_type: "file", name: "clip.mp4" })).toBe("video");
    expect(resolveFileIcon({ file_type: "file", name: "spec.pdf" })).toBe("document");
  });
});
