import { computed, reactive, readonly, toRefs } from "vue";
import type { AppConfigResponse, CurrentUser, LoginResponse } from "@/types/api";
import {
  getAppConfig,
  getCurrentUser,
  login as loginRequest,
  logout as logoutRequest,
} from "@/api/auth";
import { setAuthTokenProvider, setUnauthorizedHandler } from "@/api/http";

const AUTH_TOKEN_STORAGE_KEY = "onekey.web.jwt";
const OPEN_MODE_USERNAME = "anonymous";

const state = reactive({
  enabled: false,
  authenticated: false,
  token: "",
  currentUser: null as CurrentUser | null,
  appConfig: null as AppConfigResponse | null,
  sessionExpiresAt: 0,
  authChecked: false,
  loading: true,
  loginPending: false,
  authError: "",
});

let sessionExpiryTimer: ReturnType<typeof window.setTimeout> | null = null;

function persistToken(token: string): void {
  if (token) {
    sessionStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
  } else {
    sessionStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  }
}

function clearSessionExpiryTimer(): void {
  if (sessionExpiryTimer) {
    window.clearTimeout(sessionExpiryTimer);
    sessionExpiryTimer = null;
  }
}

function parseJwtExpiresAt(token: string): number | null {
  const payloadPart = token.split(".")[1];
  if (!payloadPart) {
    return null;
  }

  try {
    const base64 = payloadPart.replace(/-/g, "+").replace(/_/g, "/");
    const padded = `${base64}${"=".repeat((4 - (base64.length % 4)) % 4)}`;
    const payload = JSON.parse(window.atob(padded)) as { exp?: unknown };
    if (typeof payload.exp !== "number" || !Number.isFinite(payload.exp)) {
      return null;
    }
    return payload.exp * 1000;
  } catch {
    return null;
  }
}

function scheduleSessionExpiry(token: string): void {
  clearSessionExpiryTimer();

  if (!token) {
    state.sessionExpiresAt = 0;
    return;
  }

  const expiresAt =
    parseJwtExpiresAt(token) ||
    (state.appConfig?.auth.session_expires_in
      ? Date.now() + state.appConfig.auth.session_expires_in * 1000
      : 0);

  state.sessionExpiresAt = expiresAt;
  if (!expiresAt) {
    return;
  }

  const delayMs = Math.max(0, expiresAt - Date.now());
  sessionExpiryTimer = window.setTimeout(() => {
    handleUnauthorized();
  }, delayMs);
}

async function syncAppConfig(): Promise<void> {
  state.appConfig = await getAppConfig();
}

async function applySession(options: {
  token: string;
  user: CurrentUser;
  enabled: boolean;
  fallbackSessionExpiresIn?: number;
}): Promise<void> {
  state.enabled = options.enabled;
  state.authenticated = true;
  state.token = options.token;
  state.currentUser = options.user;
  state.authError = "";
  if (typeof options.fallbackSessionExpiresIn === "number") {
    state.appConfig = {
      auth: {
        session_expires_in: options.fallbackSessionExpiresIn,
      },
    };
  }
  persistToken(options.token);
  try {
    await syncAppConfig();
  } catch {
    if (!state.appConfig) {
      state.appConfig = {
        auth: {
          session_expires_in: options.fallbackSessionExpiresIn ?? 0,
        },
      };
    }
  }

  if (!state.authenticated || state.token !== options.token) {
    return;
  }

  scheduleSessionExpiry(options.token);
}

function clearSession(options: { preserveError?: boolean; keepEnabled?: boolean } = {}): void {
  const { preserveError = false, keepEnabled = true } = options;
  clearSessionExpiryTimer();
  sessionStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  state.authenticated = false;
  state.token = "";
  state.currentUser = null;
  state.sessionExpiresAt = 0;
  if (!keepEnabled) {
    state.enabled = false;
    state.appConfig = null;
  }
  if (!preserveError) {
    state.authError = "";
  }
}

async function bootstrap(): Promise<void> {
  state.loading = true;
  state.authError = "";

  const storedToken = sessionStorage.getItem(AUTH_TOKEN_STORAGE_KEY) || "";
  if (storedToken) {
    state.token = storedToken;
    try {
      const user = await getCurrentUser();
      await applySession({
        token: storedToken,
        user,
        enabled: true,
      });
      state.authChecked = true;
      state.loading = false;
      return;
    } catch {
      clearSession({ preserveError: true });
    }
  }

  try {
    const user = await getCurrentUser();
    await applySession({
      token: "",
      user,
      enabled: user.username !== OPEN_MODE_USERNAME,
    });
  } catch {
    clearSession({ preserveError: true, keepEnabled: false });
    state.enabled = true;
  } finally {
    state.authChecked = true;
    state.loading = false;
  }
}

async function login(username: string, password: string): Promise<LoginResponse> {
  state.loginPending = true;
  state.authError = "";
  try {
    const response = await loginRequest(username, password);
    await applySession({
      token: response.token,
      user: response.user,
      enabled: true,
      fallbackSessionExpiresIn: response.expires_in,
    });
    state.authChecked = true;
    return response;
  } catch (error) {
    state.authError = error instanceof Error ? error.message : "Login failed";
    throw error;
  } finally {
    state.loginPending = false;
    state.loading = false;
  }
}

async function logout(): Promise<void> {
  if (state.enabled) {
    try {
      await logoutRequest();
    } catch {
      // Keep logout local even if the server-side session is already gone.
    }
  }

  clearSession({ keepEnabled: state.enabled });
  state.authChecked = true;
  state.loading = false;
}

function handleUnauthorized(): void {
  if (!state.enabled) {
    return;
  }
  clearSession({ preserveError: true });
  state.authChecked = true;
  state.loading = false;
  state.authError = "Session expired. Please sign in again.";
}

setAuthTokenProvider(() => state.token || null);
setUnauthorizedHandler(() => {
  handleUnauthorized();
});

export function useAuthStore() {
  return {
    state: readonly(state),
    ...toRefs(state),
    authEnabled: computed(() => state.enabled),
    isAuthenticated: computed(() => state.authenticated),
    displayUsername: computed(() => {
      if (!state.currentUser) {
        return state.enabled ? "signed-out" : OPEN_MODE_USERNAME;
      }
      return state.currentUser.username;
    }),
    bootstrap,
    login,
    logout,
    clearSession,
    handleUnauthorized,
  };
}
