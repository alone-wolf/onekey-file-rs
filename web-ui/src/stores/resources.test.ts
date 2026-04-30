import { describe, expect, it } from "vitest";
import { buildManagedRootsFromAgents } from "@/lib/resource-mappers";

describe("resource mappers", () => {
  it("builds stable managed roots for agents", () => {
    const roots = buildManagedRootsFromAgents([
      {
        agent_id: "agent-a",
        display_name: "Agent A",
        hostname: "host-a",
        os: "macos",
        arch: "arm64",
        version: "0.1.0",
        status: "online",
        last_seen_at: "2026-04-03T00:00:00Z",
        capabilities: ["list_dir", "stat", "upload", "download", "mkdir"],
        root_dirs: ["/Users/demo/Documents", "/Users/demo/Downloads"],
      },
    ]);

    expect(roots).toHaveLength(2);
    expect(roots[0]?.virtual_path_prefix).toBe("/agents/agent-a/documents");
    expect(roots[1]?.virtual_path_prefix).toBe("/agents/agent-a/downloads");
    expect(roots[0]?.readonly).toBe(false);
  });

  it("deduplicates aliases when root basenames collide", () => {
    const roots = buildManagedRootsFromAgents([
      {
        agent_id: "agent-a",
        display_name: "Agent A",
        hostname: "host-a",
        os: "linux",
        arch: "x86_64",
        version: "0.1.0",
        status: "online",
        last_seen_at: "2026-04-03T00:00:00Z",
        capabilities: ["list_dir", "stat"],
        root_dirs: ["/srv/data/shared", "/opt/shared"],
      },
    ]);

    expect(roots[0]?.alias).toBe("shared");
    expect(roots[1]?.alias).toBe("shared-2");
    expect(roots[0]?.readonly).toBe(true);
  });
});
