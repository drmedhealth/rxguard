import type { ProviderId } from "@/domain/schemas";
import { fetchWithRetry } from "@/lib/http/fetchWithRetry";
import { isAbortError } from "@/lib/utils";
import { abortedError, errorFromStatus, networkError } from "./errors";

/**
 * POSTs JSON to a provider with retry on transient failures and maps every
 * failure mode (abort, network/CORS, HTTP status) to a typed AIError.
 */
export async function postToProvider(
  provider: ProviderId,
  url: string,
  headers: Record<string, string>,
  body: unknown,
  signal?: AbortSignal,
  baseUrl?: string,
): Promise<Response> {
  let response: Response;
  try {
    response = await fetchWithRetry(
      url,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify(body),
      },
      { retries: 2, signal },
    );
  } catch (error) {
    if (signal?.aborted || isAbortError(error)) throw abortedError(provider);
    throw networkError(provider, baseUrl);
  }
  if (!response.ok) {
    throw errorFromStatus(provider, response.status, await response.text().catch(() => ""));
  }
  return response;
}

/** Wraps stream reading so an abort mid-stream surfaces as a typed error. */
export async function* guardStream<T>(
  provider: ProviderId,
  source: AsyncIterable<T>,
  signal?: AbortSignal,
): AsyncGenerator<T> {
  try {
    for await (const item of source) yield item;
  } catch (error) {
    if (signal?.aborted || isAbortError(error)) throw abortedError(provider);
    throw error;
  }
}
