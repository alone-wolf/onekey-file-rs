import type { AgentNode, ManagedRoot } from "@/types/api";

function slugToken(value: string): string {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizeRealPath(path: string): string {
  const trimmed = String(path || "").trim().replace(/\\/g, "/");
  if (!trimmed) {
    return "/";
  }

  const segments = trimmed.split("/").filter(Boolean);
  const hasDrive = segments[0]?.endsWith(":");
  if (trimmed.startsWith("/")) {
    return `/${segments.join("/")}`;
  }
  if (hasDrive) {
    return segments.join("/");
  }
  return `/${segments.join("/")}`;
}

function hashText(value: string): string {
  let hash = 2166136261;
  for (const char of value) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function rootAliasBase(realPath: string): string {
  const normalized = normalizeRealPath(realPath);
  if (normalized === "/") {
    return "root";
  }
  const base = normalized.split("/").filter(Boolean).at(-1) || "root";
  return slugToken(base) || "root";
}

function rootDisplayName(realPath: string): string {
  const normalized = normalizeRealPath(realPath);
  if (normalized === "/") {
    return "/";
  }
  return normalized.split("/").filter(Boolean).at(-1) || normalized;
}

function hasAnyWriteCapability(capabilities: string[]): boolean {
  return capabilities.some((capability) =>
    ["mkdir", "rename", "move", "delete", "upload", "zip", "unzip"].includes(capability),
  );
}

export function buildManagedRootsForAgent(agent: AgentNode): ManagedRoot[] {
  const paths = [...(agent.root_dirs || [])].sort();
  const aliasCounts = new Map<string, number>();

  return paths.map((realPath) => {
    const normalizedRealPath = normalizeRealPath(realPath);
    const baseAlias = rootAliasBase(normalizedRealPath);
    const nextCount = (aliasCounts.get(baseAlias) ?? 0) + 1;
    aliasCounts.set(baseAlias, nextCount);
    const alias = nextCount === 1 ? baseAlias : `${baseAlias}-${nextCount}`;

    return {
      root_id: `${slugToken(agent.agent_id)}-${hashText(normalizedRealPath)}`,
      agent_id: agent.agent_id,
      alias,
      display_name: rootDisplayName(normalizedRealPath),
      real_path: normalizedRealPath,
      virtual_path_prefix: `/agents/${agent.agent_id}/${alias}`,
      readonly: !hasAnyWriteCapability(agent.capabilities || []),
      visible: true,
      capabilities: [...(agent.capabilities || [])],
    };
  });
}

export function buildManagedRootsFromAgents(agents: AgentNode[]): ManagedRoot[] {
  return agents
    .flatMap((agent) => buildManagedRootsForAgent(agent))
    .sort((left, right) =>
      left.agent_id.localeCompare(right.agent_id) || left.alias.localeCompare(right.alias),
    );
}
