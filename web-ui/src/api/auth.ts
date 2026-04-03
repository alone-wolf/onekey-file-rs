import type { AppConfigResponse, CurrentUser, LoginResponse } from "@/types/api";
import { jsonRequestOptions, requestJson } from "./http";

function encodeBasicAuth(username: string, password: string): string {
  return btoa(`${username}:${password}`);
}

export async function login(username: string, password: string): Promise<LoginResponse> {
  return requestJson<LoginResponse>("/api/auth/login", {
    method: "POST",
    auth: "off",
    headers: {
      Authorization: `Basic ${encodeBasicAuth(username, password)}`,
    },
  });
}

export async function getCurrentUser(): Promise<CurrentUser> {
  return requestJson<CurrentUser>("/api/auth/me");
}

export async function logout(): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>(
    "/api/auth/logout",
    jsonRequestOptions({}, { method: "POST" }),
  );
}

export async function getAppConfig(): Promise<AppConfigResponse> {
  return requestJson<AppConfigResponse>("/api/app/config");
}
