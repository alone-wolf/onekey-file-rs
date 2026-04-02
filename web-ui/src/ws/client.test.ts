import { describe, expect, it } from "vitest";
import { buildEventsWebSocketUrl } from "./client";

describe("event websocket url", () => {
  it("uses ws for http pages", () => {
    const locationLike = {
      protocol: "http:",
      host: "127.0.0.1:8080",
    } as Location;

    expect(buildEventsWebSocketUrl(locationLike)).toBe("ws://127.0.0.1:8080/api/ws/events");
  });

  it("uses wss for https pages", () => {
    const locationLike = {
      protocol: "https:",
      host: "example.com",
    } as Location;

    expect(buildEventsWebSocketUrl(locationLike)).toBe("wss://example.com/api/ws/events");
  });
});
