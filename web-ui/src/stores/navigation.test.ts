import { describe, expect, it } from "vitest";
import { buildNavigationUrl, readNavigationStateFromUrl } from "./navigation";

describe("navigation url helpers", () => {
  it("reads the agents home path from the current url", () => {
    const locationLike = {
      href: "http://127.0.0.1:8080/?virtual_path=%2Fagents",
    } as Location;

    expect(readNavigationStateFromUrl(locationLike)).toEqual({
      virtualPath: "/agents",
    });
  });

  it("reads virtual_path from the current url", () => {
    const locationLike = {
      href: "http://127.0.0.1:8080/?virtual_path=%2Fagents%2Fagent-a%2Fhome%2Fdocs",
    } as Location;

    expect(readNavigationStateFromUrl(locationLike)).toEqual({
      virtualPath: "/agents/agent-a/home/docs",
    });
  });

  it("builds a url with only virtual_path state", () => {
    const locationLike = {
      href: "http://127.0.0.1:8080/?showHidden=true&filter=tmp",
    } as Location;

    expect(
      buildNavigationUrl(
        {
          virtualPath: "/agents/agent-a/home/docs",
        },
        locationLike,
      ),
    ).toBe("/?virtual_path=%2Fagents%2Fagent-a%2Fhome%2Fdocs");
  });

  it("builds a url for the agents home path", () => {
    const locationLike = {
      href: "http://127.0.0.1:8080/?showHidden=true&filter=tmp",
    } as Location;

    expect(
      buildNavigationUrl(
        {
          virtualPath: "/agents",
        },
        locationLike,
      ),
    ).toBe("/?virtual_path=%2Fagents");
  });
});
