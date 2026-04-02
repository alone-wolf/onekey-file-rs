import { describe, expect, it } from "vitest";
import { buildNavigationUrl, readNavigationStateFromUrl } from "./navigation";

describe("navigation url helpers", () => {
  it("reads agent and path from the current url", () => {
    const locationLike = {
      href: "http://127.0.0.1:8080/?agent=agent-a&path=%2FUsers%2Fwolf%2Fdocs",
    } as Location;

    expect(readNavigationStateFromUrl(locationLike)).toEqual({
      agentId: "agent-a",
      path: "/Users/wolf/docs",
    });
  });

  it("builds a url with only agent and path state", () => {
    const locationLike = {
      href: "http://127.0.0.1:8080/?showHidden=true&filter=tmp",
    } as Location;

    expect(
      buildNavigationUrl(
        {
          agentId: "agent-a",
          path: "/Users/wolf/docs",
        },
        locationLike,
      ),
    ).toBe("/?agent=agent-a&path=%2FUsers%2Fwolf%2Fdocs");
  });
});
