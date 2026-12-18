import { AxiosError, AxiosRequestConfig, AxiosResponse } from "axios";

/**
 * The API client refreshes an expired access token once (single-flight)
 * and retries the failed requests; if the refresh fails, the registered
 * session-expired handler runs and the requests reject.
 */

const ok = (config: AxiosRequestConfig, status = 200): AxiosResponse => ({
  data: {},
  status,
  statusText: String(status),
  headers: {},
  config: config as never,
});

const unauthorized = (config: AxiosRequestConfig) =>
  new AxiosError(
    "Unauthorized",
    "ERR_BAD_REQUEST",
    config as never,
    {},
    ok(config, 401) as never
  );

// Fresh module instance per test: the refresh promise and the session
// handler are module-level state.
const loadModule = async () => {
  jest.resetModules();
  return import("./api-client");
};

describe("api client 401 interceptor", () => {
  it("refreshes once for concurrent 401s and retries every request", async () => {
    const { createApiClient } = await loadModule();
    const client = createApiClient();
    let refreshCalls = 0;
    const attempts: Record<string, number> = {};

    client.defaults.adapter = async (config) => {
      if (config.url === "/api/sessions") {
        refreshCalls++;
        return ok(config, 204);
      }
      const key = config.url!;
      attempts[key] = (attempts[key] ?? 0) + 1;
      if (attempts[key] === 1) {
        throw unauthorized(config);
      }
      return ok(config);
    };

    const results = await Promise.all([
      client.get("/api/things/a"),
      client.get("/api/things/b"),
    ]);

    expect(results.map((r) => r.status)).toEqual([200, 200]);
    expect(refreshCalls).toBe(1);
    expect(attempts).toEqual({ "/api/things/a": 2, "/api/things/b": 2 });
  });

  it("redirects via the session-expired handler and rejects when refresh fails", async () => {
    const { createApiClient, registerSessionExpiredHandler } = await loadModule();
    const client = createApiClient();
    const onExpired = jest.fn();
    registerSessionExpiredHandler(onExpired);
    client.defaults.adapter = async (config) => {
      throw unauthorized(config);
    };

    await expect(client.get("/api/things/a")).rejects.toBeInstanceOf(
      AxiosError
    );
    expect(onExpired).toHaveBeenCalledTimes(1);
  });

  it("does not refresh or redirect for session requests themselves", async () => {
    const { createApiClient, registerSessionExpiredHandler } = await loadModule();
    const client = createApiClient();
    const onExpired = jest.fn();
    registerSessionExpiredHandler(onExpired);
    let calls = 0;
    client.defaults.adapter = async (config) => {
      calls++;
      throw unauthorized(config);
    };

    await expect(client.patch("/api/sessions")).rejects.toBeInstanceOf(
      AxiosError
    );
    expect(calls).toBe(1);
    expect(onExpired).not.toHaveBeenCalled();
  });

  it("retries a failed request only once", async () => {
    const { createApiClient } = await loadModule();
    const client = createApiClient();
    let thingCalls = 0;

    client.defaults.adapter = async (config) => {
      if (config.url === "/api/sessions") {
        return ok(config, 204);
      }
      thingCalls++;
      throw unauthorized(config);
    };

    await expect(client.get("/api/things/a")).rejects.toBeInstanceOf(
      AxiosError
    );
    expect(thingCalls).toBe(2); // original + one retry, no loop
  });

  it("does not refresh once the session is ending", async () => {
    const { createApiClient, markSessionEnding, registerSessionExpiredHandler } =
      await loadModule();
    const client = createApiClient();
    const onExpired = jest.fn();
    registerSessionExpiredHandler(onExpired);
    let refreshCalls = 0;

    client.defaults.adapter = async (config) => {
      if (config.url === "/api/sessions") {
        refreshCalls++;
        return ok(config, 204);
      }
      throw unauthorized(config);
    };

    markSessionEnding();

    await expect(client.get("/api/things/a")).rejects.toBeInstanceOf(
      AxiosError
    );
    expect(refreshCalls).toBe(0);
    expect(onExpired).not.toHaveBeenCalled();
  });

  it("refreshes again after resetSessionEnding (new sign-in)", async () => {
    const { createApiClient, markSessionEnding, resetSessionEnding } =
      await loadModule();
    const client = createApiClient();
    let refreshCalls = 0;
    let attempts = 0;

    client.defaults.adapter = async (config) => {
      if (config.url === "/api/sessions") {
        refreshCalls++;
        return ok(config, 204);
      }
      attempts++;
      if (attempts === 1) {
        throw unauthorized(config);
      }
      return ok(config);
    };

    markSessionEnding();
    resetSessionEnding();

    await expect(client.get("/api/things/a")).resolves.toMatchObject({
      status: 200,
    });
    expect(refreshCalls).toBe(1);
  });

  it("ignores a 401 from a request sent in an earlier session", async () => {
    const {
      createApiClient,
      markSessionEnding,
      resetSessionEnding,
      registerSessionExpiredHandler,
    } = await loadModule();
    const client = createApiClient();
    const onExpired = jest.fn();
    registerSessionExpiredHandler(onExpired);
    let refreshCalls = 0;
    let resolveStale: (() => void) | undefined;
    let markSent: () => void = () => {};
    const sent = new Promise<void>((resolve) => {
      markSent = resolve;
    });

    client.defaults.adapter = async (config) => {
      if (config.url === "/api/sessions") {
        refreshCalls++;
        return ok(config, 204);
      }
      if (config.url === "/api/stale") {
        // The request was sent in session A and answers only after the
        // user signed out and back in (session B).
        markSent();
        await new Promise<void>((resolve) => {
          resolveStale = resolve;
        });
        throw unauthorized(config);
      }
      return ok(config);
    };

    const stale = client.get("/api/stale");
    await sent;
    markSessionEnding(); // sign out
    resetSessionEnding(); // sign in again
    resolveStale!();

    await expect(stale).rejects.toBeInstanceOf(AxiosError);
    expect(refreshCalls).toBe(0);
    expect(onExpired).not.toHaveBeenCalled();
  });
});
