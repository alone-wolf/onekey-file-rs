import type {
  AgentNode,
  ServerEvent,
  TaskErrorPayload,
  TaskStatusPayload,
  TaskSummary,
  TransferProgressPayload,
} from "./api";

export const SERVER_EVENT_KIND = {
  agentStatusChanged: "agent.status.changed",
  taskSeeded: "task.seeded",
  taskStatus: "task.status",
  taskStatusChanged: "task.status.changed",
  taskError: "task.error",
  transferProgress: "transfer.progress",
} as const;

export type KnownServerEventKind =
  (typeof SERVER_EVENT_KIND)[keyof typeof SERVER_EVENT_KIND];

export interface KnownServerEventPayloadMap {
  "agent.status.changed": AgentNode;
  "task.seeded": TaskSummary;
  "task.status": TaskStatusPayload;
  "task.status.changed": TaskStatusPayload;
  "task.error": TaskErrorPayload;
  "transfer.progress": TransferProgressPayload;
}

export type KnownServerEvent = {
  [K in KnownServerEventKind]: ServerEvent<KnownServerEventPayloadMap[K]> & { kind: K };
}[KnownServerEventKind];

export interface HttpRuntimeConfig {
  baseUrl?: string;
}

export interface RequestOptions {
  method?: string;
  headers?: HeadersInit;
  body?: BodyInit | null;
  signal?: AbortSignal;
  auth?: "required" | "optional" | "off";
}
