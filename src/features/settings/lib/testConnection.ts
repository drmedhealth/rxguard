import { ConnectionProbeSchema, type ProviderId } from "@/domain/schemas";
import { describeError } from "@/lib/ai/errors";
import { buildProvider } from "./activeProvider";

export type TestResult =
  { ok: true; latencyMs: number } | { ok: false; title: string; hint?: string };

/** Sends a tiny structured-output request to verify key, model and JSON support. */
export async function testConnection(
  provider: ProviderId,
  apiKeyOverride: string | undefined,
  signal: AbortSignal,
): Promise<TestResult> {
  const llm = await buildProvider(provider, apiKeyOverride);
  if (!llm) return { ok: false, title: "Enter an API key first." };
  const started = performance.now();
  try {
    const result = await llm.generateJSON(
      ConnectionProbeSchema,
      [{ role: "user", content: 'Connection test. Respond with the JSON object {"ok": true}.' }],
      [],
      { signal, maxTokens: 4000, schemaName: "connection_probe" },
    );
    if (!result.ok) return { ok: false, title: "The model responded, but not as expected." };
    return { ok: true, latencyMs: Math.round(performance.now() - started) };
  } catch (error) {
    return { ok: false, ...describeError(error) };
  }
}
