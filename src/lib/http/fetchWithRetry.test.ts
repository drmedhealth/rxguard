import { jsonResponse } from "@/test/fixtures";
import { afterEach, describe, expect, it, vi } from "vitest";
import { backoffDelay, fetchJSON, fetchWithRetry, HttpError } from "./fetchWithRetry";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("backoffDelay", () => {
  it("grows exponentially within jitter bounds and is capped", () => {
    expect(backoffDelay(0, 400, 8000, null, () => 0)).toBe(200);
    expect(backoffDelay(2, 400, 8000, null, () => 1)).toBe(1600);
    expect(backoffDelay(10, 400, 8000, null, () => 1)).toBe(8000);
  });
  it("honours Retry-After seconds", () => {
    expect(backoffDelay(0, 400, 8000, "3")).toBe(3000);
    expect(backoffDelay(0, 400, 8000, "120")).toBe(8000);
  });
});

describe("fetchWithRetry", () => {
  it("retries retryable statuses then succeeds", async () => {
    vi.useFakeTimers();
    const mock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({}, 503))
      .mockResolvedValueOnce(jsonResponse({ ok: 1 }));
    vi.stubGlobal("fetch", mock);
    const pending = fetchWithRetry("https://x.test");
    await vi.runAllTimersAsync();
    expect((await pending).status).toBe(200);
    expect(mock).toHaveBeenCalledTimes(2);
  });

  it("does not retry client errors", async () => {
    const mock = vi.fn().mockResolvedValue(jsonResponse({}, 400));
    vi.stubGlobal("fetch", mock);
    expect((await fetchWithRetry("https://x.test")).status).toBe(400);
    expect(mock).toHaveBeenCalledTimes(1);
  });

  it("stops immediately when aborted", async () => {
    const controller = new AbortController();
    const mock = vi.fn().mockImplementation(() => {
      controller.abort();
      return Promise.reject(new DOMException("Aborted", "AbortError"));
    });
    vi.stubGlobal("fetch", mock);
    await expect(
      fetchWithRetry("https://x.test", {}, { signal: controller.signal }),
    ).rejects.toThrow();
    expect(mock).toHaveBeenCalledTimes(1);
  });

  it("fetchJSON throws HttpError for non-2xx", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ e: 1 }, 404)));
    await expect(fetchJSON("https://x.test")).rejects.toBeInstanceOf(HttpError);
  });
});
