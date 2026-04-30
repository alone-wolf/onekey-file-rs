import type { ServerEvent } from "@/types/api";
import type { KnownServerEvent, KnownServerEventKind } from "@/types/domain";

const knownEventKinds = new Set<KnownServerEventKind>([
  "agent.status.changed",
  "task.seeded",
  "task.status",
  "task.status.changed",
  "task.error",
  "transfer.progress",
]);

export function isServerEvent(value: unknown): value is ServerEvent {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Partial<ServerEvent>;
  return typeof candidate.kind === "string" && "payload" in candidate;
}

export function isKnownServerEvent(value: unknown): value is KnownServerEvent {
  return isServerEvent(value) && knownEventKinds.has(value.kind as KnownServerEventKind);
}

export function parseServerEvent(raw: string): ServerEvent {
  return JSON.parse(raw) as ServerEvent;
}
