import { type Medication, NO_PRN_LIMITS } from "@/domain/schemas";

/** Builds a valid medication for tests. */
export function makeMed(overrides: Partial<Medication> = {}): Medication {
  return {
    id: "m_test",
    name: "Testamol",
    rxcui: null,
    ingredients: ["testamol"],
    strength: "10 mg",
    dose: "1 tablet",
    frequency: "once-daily",
    times: ["08:00"],
    instructions: "",
    source: "manual",
    addedAt: "2026-01-01T08:00:00.000Z",
    prn: NO_PRN_LIMITS,
    supply: null,
    ...overrides,
  };
}

/** A fetch Response with a JSON body. */
export function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** A streaming Response that emits the given text chunks. */
export function streamResponse(chunks: string[], status = 200): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Response(stream, { status });
}

export async function collect(iterable: AsyncIterable<string>): Promise<string> {
  let out = "";
  for await (const chunk of iterable) out += chunk;
  return out;
}
