import { isAbortError, sleep } from "@/lib/utils";

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly body: string,
    readonly url: string,
  ) {
    super(`HTTP ${status} for ${url}`);
    this.name = "HttpError";
  }
}

export interface RetryOptions {
  retries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  signal?: AbortSignal;
  /** Status codes that should be retried. */
  retryOn?: readonly number[];
}

export const RETRYABLE_STATUS = [408, 425, 429, 500, 502, 503, 504] as const;

/** Exponential backoff with jitter, honouring a Retry-After header (seconds) when present. */
export function backoffDelay(
  attempt: number,
  baseDelayMs: number,
  maxDelayMs: number,
  retryAfterHeader?: string | null,
  random: () => number = Math.random,
): number {
  const retryAfterSeconds = retryAfterHeader ? Number(retryAfterHeader) : Number.NaN;
  if (Number.isFinite(retryAfterSeconds) && retryAfterSeconds >= 0) {
    return Math.min(retryAfterSeconds * 1000, maxDelayMs);
  }
  const exp = Math.min(maxDelayMs, baseDelayMs * 2 ** attempt);
  return Math.round(exp / 2 + random() * (exp / 2));
}

/**
 * `fetch` with retry on transient failures (network errors and retryable status
 * codes). Aborts immediately when the signal fires. Non-retryable responses are
 * returned as-is so callers can map them to domain errors.
 */
export async function fetchWithRetry(
  input: string,
  init: RequestInit = {},
  {
    retries = 3,
    baseDelayMs = 400,
    maxDelayMs = 8000,
    signal,
    retryOn = RETRYABLE_STATUS,
  }: RetryOptions = {},
): Promise<Response> {
  for (let attempt = 0; ; attempt += 1) {
    let delay: number;
    try {
      const response = await fetch(input, { ...init, signal: signal ?? init.signal });
      if (!retryOn.includes(response.status) || attempt >= retries) return response;
      delay = backoffDelay(attempt, baseDelayMs, maxDelayMs, response.headers.get("retry-after"));
    } catch (error) {
      if (signal?.aborted || isAbortError(error) || attempt >= retries) throw error;
      delay = backoffDelay(attempt, baseDelayMs, maxDelayMs);
    }
    await sleep(delay, signal);
  }
}

/** Fetches JSON with retry; throws HttpError on non-2xx. */
export async function fetchJSON<T>(url: string, options: RetryOptions = {}): Promise<T> {
  const response = await fetchWithRetry(url, { headers: { Accept: "application/json" } }, options);
  if (!response.ok) {
    throw new HttpError(response.status, await response.text().catch(() => ""), url);
  }
  return (await response.json()) as T;
}
