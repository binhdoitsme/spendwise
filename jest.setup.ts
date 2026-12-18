import "@testing-library/jest-dom";

// jsdom has no IndexedDB; Dexie (offline cache) needs one in tests.
import "fake-indexeddb/auto";
import { deserialize, serialize } from "node:v8";

// jsdom also lacks structuredClone, which Dexie uses to store objects.
if (typeof globalThis.structuredClone === "undefined") {
  globalThis.structuredClone = <T>(value: T): T =>
    deserialize(serialize(value)) as T;
}

// jsdom replaces Node's fetch globals; NextRequest/NextResponse (proxy,
// route handlers) need the real ones. Node exposes them lazily via
// globalThis only outside jsdom, so pull them from undici if present,
// otherwise leave jsdom's versions (Next's edge ponyfill may supply its own).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const g = globalThis as any;
try {
  // undici is the fetch implementation backing Node's globals
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const undici = require("undici");
  if (typeof g.Request === "undefined" && undici.Request) g.Request = undici.Request;
  if (typeof g.Response === "undefined" && undici.Response) g.Response = undici.Response;
  if (typeof g.Headers === "undefined" && undici.Headers) g.Headers = undici.Headers;
} catch {
  // undici not directly available (pnpm layout) — fall through to jsdom globals
}

// jsdom polyfills needed by Radix primitives (Select, Popover, etc.)
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}
global.ResizeObserver = ResizeObserverMock as never;

if (typeof window !== "undefined" && !window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
}

if (typeof window !== "undefined") {
  window.HTMLElement.prototype.scrollIntoView = () => {};
  if (!window.HTMLElement.prototype.hasPointerCapture) {
    window.HTMLElement.prototype.hasPointerCapture = () => false;
  }
  if (!window.HTMLElement.prototype.releasePointerCapture) {
    window.HTMLElement.prototype.releasePointerCapture = () => {};
  }
}
