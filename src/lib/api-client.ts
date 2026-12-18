import axios, { AxiosError, AxiosInstance } from "axios";

const SESSION_URL = "/api/sessions";

type SessionExpiredHandler = () => void;

// Single-flight refresh: concurrent 401s share one PATCH /api/sessions.
let refreshPromise: Promise<void> | null = null;
let sessionExpiredHandler: SessionExpiredHandler | null = null;

// Once sign-out starts the session cookies are about to be deleted, so a
// refresh would only race the DELETE and fail with a 400. Requests that get
// a 401 after this point just reject.
let sessionEnding = false;

// Bumped whenever the session changes (sign-out starts, sign-in succeeds).
// A 401 belongs to the session the request was sent under: if that session
// is gone, refreshing (or running the expired handler) would act on the
// newer one - e.g. an old categories request answering after a re-sign-in
// would log the new session out.
let sessionEpoch = 0;

/** Call before signing out so in-flight 401s stop trying to refresh. */
export function markSessionEnding() {
  sessionEnding = true;
  sessionEpoch++;
}

/** Call after a new sign-in so the client refreshes again in this tab. */
export function resetSessionEnding() {
  sessionEnding = false;
  sessionEpoch++;
}

/** Register what happens when a refresh fails (redirect to sign-in). */
export function registerSessionExpiredHandler(handler: SessionExpiredHandler) {
  sessionExpiredHandler = handler;
}

const apiClient: AxiosInstance = axios.create({
  timeout: 10_000,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
});

// Stamp every request with the session it was sent under.
apiClient.interceptors.request.use((config) => {
  (config as typeof config & { _sessionEpoch?: number })._sessionEpoch =
    sessionEpoch;
  return config;
});

// Goes through the same client (so it shares its adapter/credentials) but is
// excluded from the 401 handling below by URL.
const refreshSession = (): Promise<void> => {
  refreshPromise ??= apiClient
    .patch(SESSION_URL)
    .then(() => undefined)
    .finally(() => {
      refreshPromise = null;
    });
  return refreshPromise;
};

// Auto retry on expired access tokens: wait for one shared refresh, then
// retry once. A failed refresh expires the session (reject + redirect).
apiClient.interceptors.response.use(null, async (error: AxiosError) => {
  const config = error.config as
    | (typeof error.config & { _retry?: boolean; _sessionEpoch?: number })
    | undefined;
  const is401 = error.response?.status === 401;
  const isSessionRequest = config?.url?.startsWith(SESSION_URL);
  // The session changed since this request was sent: its 401 says nothing
  // about the current session, so neither refresh nor log out.
  const isStaleSession = config?._sessionEpoch !== sessionEpoch;

  if (
    !is401 ||
    !config ||
    config._retry ||
    isSessionRequest ||
    sessionEnding ||
    isStaleSession
  ) {
    return Promise.reject(error);
  }

  config._retry = true;
  const epoch = sessionEpoch;
  try {
    await refreshSession();
  } catch {
    // Only expire the session this request belongs to.
    if (epoch === sessionEpoch) {
      sessionExpiredHandler?.();
    }
    return Promise.reject(error);
  }
  return apiClient(config);
});

export const createApiClient = () => {
  return apiClient;
};

export abstract class ApiClientWrapper {
  constructor(protected readonly client: AxiosInstance = createApiClient()) {}
}
