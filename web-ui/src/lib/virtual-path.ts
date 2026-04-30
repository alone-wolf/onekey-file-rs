export interface ParsedVirtualPath {
  agentId: string;
  rootAlias: string;
  relativePath: string;
  virtualPath: string;
}

export interface ParsedVirtualNavigationPath {
  kind: "home" | "agent" | "root" | "directory" | "invalid";
  agentId: string;
  rootAlias: string;
  relativePath: string;
  virtualPath: string;
}

export function normalizeVirtualPath(path: string): string {
  const trimmed = String(path || "").trim();
  const segments = trimmed.split("/").filter(Boolean);
  return `/${segments.join("/")}` || "/";
}

export function buildAgentsHomePath(): string {
  return "/agents";
}

export function buildAgentHomePath(agentId: string): string {
  return normalizeVirtualPath(`/agents/${agentId}`);
}

export function buildVirtualPath(
  agentId: string,
  rootAlias: string,
  relativePath = "",
): string {
  const prefix = normalizeVirtualPath(`/agents/${agentId}/${rootAlias}`);
  const relative = String(relativePath || "")
    .replace(/\\/g, "/")
    .split("/")
    .filter(Boolean)
    .join("/");
  return relative ? `${prefix}/${relative}` : prefix;
}

export function parseVirtualNavigationPath(path: string): ParsedVirtualNavigationPath {
  const normalized = normalizeVirtualPath(path);
  const parts = normalized.split("/").filter(Boolean);
  if (parts[0] !== "agents") {
    return {
      kind: "invalid",
      agentId: "",
      rootAlias: "",
      relativePath: "",
      virtualPath: normalized,
    };
  }

  if (parts.length === 1) {
    return {
      kind: "home",
      agentId: "",
      rootAlias: "",
      relativePath: "",
      virtualPath: normalized,
    };
  }

  if (parts.length === 2) {
    return {
      kind: "agent",
      agentId: parts[1],
      rootAlias: "",
      relativePath: "",
      virtualPath: normalized,
    };
  }

  return {
    kind: parts.length === 3 ? "root" : "directory",
    agentId: parts[1],
    rootAlias: parts[2],
    relativePath: parts.slice(3).join("/"),
    virtualPath: normalized,
  };
}

export function parseVirtualPath(path: string): ParsedVirtualPath | null {
  const parsed = parseVirtualNavigationPath(path);
  if (parsed.kind === "invalid" || parsed.kind === "home" || parsed.kind === "agent") {
    return null;
  }

  return {
    agentId: parsed.agentId,
    rootAlias: parsed.rootAlias,
    relativePath: parsed.relativePath,
    virtualPath: parsed.virtualPath,
  };
}

export function getVirtualPathParent(path: string): string | null {
  const parsed = parseVirtualNavigationPath(path);
  if (parsed.kind === "invalid" || parsed.kind === "home") {
    return null;
  }

  if (parsed.kind === "agent") {
    return buildAgentsHomePath();
  }

  if (!parsed.relativePath) {
    return buildAgentHomePath(parsed.agentId);
  }

  const parts = parsed.relativePath.split("/").filter(Boolean);
  if (parts.length <= 1) {
    return buildVirtualPath(parsed.agentId, parsed.rootAlias);
  }

  return buildVirtualPath(parsed.agentId, parsed.rootAlias, parts.slice(0, -1).join("/"));
}

export function appendVirtualPath(basePath: string, childName: string): string {
  const base = normalizeVirtualPath(basePath);
  const next = String(childName || "")
    .replace(/\\/g, "/")
    .split("/")
    .filter(Boolean)
    .join("/");
  return next ? `${base}/${next}` : base;
}

export function getVirtualPathSegments(path: string): string[] {
  const parsed = parseVirtualPath(path);
  if (!parsed) {
    return [];
  }
  return parsed.relativePath ? parsed.relativePath.split("/").filter(Boolean) : [];
}
