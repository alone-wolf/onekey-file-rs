import type { EventAuthMessage } from "@/types/api";
import type { KnownServerEvent, KnownServerEventKind } from "@/types/domain";
import { isKnownServerEvent, parseServerEvent } from "./events";

export interface EventSocketClientOptions {
  getToken: () => string | null;
  onEvent?: (event: KnownServerEvent) => void;
  onOpen?: () => void;
  onClose?: (event: CloseEvent) => void;
  onError?: (event: Event) => void;
  onUnauthorized?: () => void;
  reconnectDelayMs?: number;
  autoReconnect?: boolean;
}

export const KNOWN_EVENT_KINDS: KnownServerEventKind[] = [
  "agent.status.changed",
  "task.seeded",
  "task.status",
  "task.status.changed",
  "task.error",
  "transfer.progress",
];

export function buildEventsWebSocketUrl(locationLike: Location = window.location): string {
  const protocol = locationLike.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${locationLike.host}/api/ws/events`;
}

export class EventSocketClient {
  private readonly getToken: () => string | null;
  private readonly onEvent?: (event: KnownServerEvent) => void;
  private readonly onOpen?: () => void;
  private readonly onClose?: (event: CloseEvent) => void;
  private readonly onError?: (event: Event) => void;
  private readonly onUnauthorized?: () => void;
  private readonly reconnectDelayMs: number;
  private readonly autoReconnect: boolean;
  private socket: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private awaitingAuth = false;
  private manuallyClosed = false;

  constructor(options: EventSocketClientOptions) {
    this.getToken = options.getToken;
    this.onEvent = options.onEvent;
    this.onOpen = options.onOpen;
    this.onClose = options.onClose;
    this.onError = options.onError;
    this.onUnauthorized = options.onUnauthorized;
    this.reconnectDelayMs = options.reconnectDelayMs ?? 1000;
    this.autoReconnect = options.autoReconnect ?? true;
  }

  connect(): void {
    this.manuallyClosed = false;
    this.clearReconnectTimer();
    this.disconnectSocket();

    const socket = new WebSocket(buildEventsWebSocketUrl());
    this.socket = socket;
    this.awaitingAuth = false;

    socket.addEventListener("open", () => {
      if (this.socket !== socket) {
        return;
      }

      const token = this.getToken();
      if (token) {
        const authMessage: EventAuthMessage = {
          type: "auth",
          token,
        };
        this.awaitingAuth = true;
        socket.send(JSON.stringify(authMessage));
      }

      this.onOpen?.();
    });

    socket.addEventListener("message", (messageEvent) => {
      if (this.socket !== socket) {
        return;
      }

      this.awaitingAuth = false;
      const event = parseServerEvent(String(messageEvent.data));
      if (isKnownServerEvent(event)) {
        this.onEvent?.(event);
      }
    });

    socket.addEventListener("close", (closeEvent) => {
      if (this.socket !== socket) {
        return;
      }

      const closedWhileAwaitingAuth = this.awaitingAuth;
      this.awaitingAuth = false;
      this.socket = null;
      this.onClose?.(closeEvent);

      if (this.manuallyClosed) {
        return;
      }

      if (closedWhileAwaitingAuth && this.getToken()) {
        this.onUnauthorized?.();
        return;
      }

      if (this.autoReconnect) {
        this.reconnectTimer = window.setTimeout(() => {
          this.reconnectTimer = null;
          this.connect();
        }, this.reconnectDelayMs);
      }
    });

    socket.addEventListener("error", (errorEvent) => {
      this.onError?.(errorEvent);
    });
  }

  disconnect(): void {
    this.manuallyClosed = true;
    this.clearReconnectTimer();
    this.disconnectSocket();
  }

  isConnected(): boolean {
    return this.socket?.readyState === WebSocket.OPEN;
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private disconnectSocket(): void {
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
    this.awaitingAuth = false;
  }
}
