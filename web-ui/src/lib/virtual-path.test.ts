import { describe, expect, it } from "vitest";
import {
  appendVirtualPath,
  buildAgentHomePath,
  buildAgentsHomePath,
  buildVirtualPath,
  getVirtualPathParent,
  normalizeVirtualPath,
  parseVirtualNavigationPath,
  parseVirtualPath,
} from "./virtual-path";

describe("virtual path helpers", () => {
  it("normalizes nested slashes", () => {
    expect(normalizeVirtualPath("//agents//agent-a//home///docs")).toBe(
      "/agents/agent-a/home/docs",
    );
  });

  it("builds and parses a virtual path", () => {
    const path = buildVirtualPath("agent-a", "home", "docs/report.txt");
    expect(path).toBe("/agents/agent-a/home/docs/report.txt");
    expect(parseVirtualPath(path)).toEqual({
      agentId: "agent-a",
      rootAlias: "home",
      relativePath: "docs/report.txt",
      virtualPath: "/agents/agent-a/home/docs/report.txt",
    });
  });

  it("resolves parent paths", () => {
    expect(getVirtualPathParent("/agents/agent-a/home/docs/report.txt")).toBe(
      "/agents/agent-a/home/docs",
    );
    expect(getVirtualPathParent("/agents/agent-a/home")).toBe("/agents/agent-a");
    expect(getVirtualPathParent("/agents/agent-a")).toBe("/agents");
    expect(getVirtualPathParent("/agents")).toBeNull();
  });

  it("appends child names to a virtual path", () => {
    expect(appendVirtualPath("/agents/agent-a/home/docs", "report.txt")).toBe(
      "/agents/agent-a/home/docs/report.txt",
    );
  });

  it("builds container paths", () => {
    expect(buildAgentsHomePath()).toBe("/agents");
    expect(buildAgentHomePath("agent-a")).toBe("/agents/agent-a");
  });

  it("classifies container and directory paths", () => {
    expect(parseVirtualNavigationPath("/agents")).toMatchObject({
      kind: "home",
      virtualPath: "/agents",
    });
    expect(parseVirtualNavigationPath("/agents/agent-a")).toMatchObject({
      kind: "agent",
      agentId: "agent-a",
      virtualPath: "/agents/agent-a",
    });
    expect(parseVirtualNavigationPath("/agents/agent-a/home")).toMatchObject({
      kind: "root",
      agentId: "agent-a",
      rootAlias: "home",
    });
  });
});
