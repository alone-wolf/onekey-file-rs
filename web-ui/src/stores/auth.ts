import { computed, reactive, readonly, toRefs } from "vue";
import type { CurrentUser, LoginResponse } from "@/types/api";
import { getCurrentUser, login as loginRequest, logout as logoutRequest } from "@/api/auth";
import { setAuthTokenProvider, setUnauthorizedHandler } from "@/api/http";

const AUTH_TOKEN_STORAGE_KEY = "onekey.web.jwt";
const OPEN_MODE_USERNAME = "anonymous";

const state = reactive({
  enabled: false,
  authenticated: false,
  token: "",
  currentUser: null as CurrentUser | null,
  authChecked: false,
  loading: true,
  loginPending: false,
  authError: "",
});

function persistToken(token: string): void {
  if (token) {
    sessionStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
  } else {
    sessionStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  }
}

function applySession(options: { token: string; user: CurrentUser; enabled: boolean }): void {
  state.enabled = options.enabled;
  state.authenticated = true;
  state.token = options.token;
  state.currentUser = options.user;
  state.authError = "";
  persistToken(options.token);
}

function clearSession(options: { preserveError?: boolean; keepEnabled?: boolean } = {}): void {
  const { preserveError = false, keepEnabled = true } = options;
  sessionStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  state.authenticated = false;
  state.token = "";
  state.currentUser = null;
  if (!keepEnabled) {
    state.enabled = false;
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
      applySession({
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
    applySession({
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
    applySession({
      token: response.token,
      user: response.user,
      enabled: true,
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
