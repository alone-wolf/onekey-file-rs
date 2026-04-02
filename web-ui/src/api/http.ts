import type { ApiError } from "@/types/api";
import type { HttpRuntimeConfig, RequestOptions } from "@/types/domain";

type TokenProvider = () => string | null;
type UnauthorizedHandler = (error: HttpError) => void;

const runtimeConfig: HttpRuntimeConfig = {
  baseUrl: "",
};

let tokenProvider: TokenProvider = () => null;
let unauthorizedHandler: UnauthorizedHandler | null = null;

export class HttpError extends Error {
  readonly status: number;
  readonly apiError: ApiError | null;

  constructor(message: string, status: number, apiError: ApiError | null = null) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.apiError = apiError;
  }
}

export function configureHttpRuntime(config: HttpRuntimeConfig): void {
  runtimeConfig.baseUrl = config.baseUrl ?? "";
}

export function setAuthTokenProvider(provider: TokenProvider): void {
  tokenProvider = provider;
}

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

function buildUrl(path: string): string {
  if (/^https?:\/\//.test(path)) {
    return path;
  }
  return `${runtimeConfig.baseUrl ?? ""}${path}`;
}

function buildHeaders(options: RequestOptions): Headers {
  const headers = new Headers(options.headers ?? {});
  const authMode = options.auth ?? "required";
  const token = tokenProvider();

  if (authMode !== "off" && token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  return headers;
}

async function parseApiError(response: Response): Promise<ApiError | null> {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    return null;
  }

  try {
    return (await response.json()) as ApiError;
  } catch {
    return null;
  }
}

async function ensureOk(response: Response): Promise<Response> {
  if (response.ok) {
    return response;
  }

  const apiError = await parseApiError(response);
  const error = new HttpError(
    apiError?.message || `Request failed with status ${response.status}`,
    response.status,
    apiError,
  );

  if (response.status === 401) {
    unauthorizedHandler?.(error);
  }

  throw error;
}

export async function requestRaw(path: string, options: RequestOptions = {}): Promise<Response> {
  const response = await fetch(buildUrl(path), {
    method: options.method ?? "GET",
    headers: buildHeaders(options),
    body: options.body,
    signal: options.signal,
  });

  return ensureOk(response);
}

export async function requestJson<TResponse>(
  path: string,
  options: RequestOptions = {},
): Promise<TResponse> {
  const response = await requestRaw(path, options);
  return (await response.json()) as TResponse;
}

export async function requestBlob(
  path: string,
  options: RequestOptions = {},
): Promise<{ blob: Blob; response: Response }> {
  const response = await requestRaw(path, options);
  return {
    blob: await response.blob(),
    response,
  };
}

export function jsonRequestOptions<TBody>(body: TBody, options: RequestOptions = {}): RequestOptions {
  return {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
    body: JSON.stringify(body),
  };
}
