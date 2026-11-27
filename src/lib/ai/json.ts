import { z } from "zod";
import type { JSONSchema } from "./types";

/**
 * Converts a zod schema to a plain JSON Schema accepted by every provider:
 * draft-07 style, no `$schema` key, closed objects.
 */
export function toProviderJSONSchema(schema: z.ZodType): JSONSchema {
  const json = closeObjects(z.toJSONSchema(schema, { target: "draft-7", io: "output" }));
  delete json.$schema;
  return json;
}

/**
 * Strict structured-output modes (OpenAI strict, Anthropic) require every object
 * to list all properties as required and to forbid additional properties.
 */
function closeObjects(node: unknown): JSONSchema {
  if (Array.isArray(node)) return node.map(closeObjects) as unknown as JSONSchema;
  if (!node || typeof node !== "object") return node as JSONSchema;
  const out: JSONSchema = {};
  for (const [key, value] of Object.entries(node)) {
    out[key] = value && typeof value === "object" ? closeObjects(value) : value;
  }
  if (out.type === "object" && out.properties && typeof out.properties === "object") {
    out.required = Object.keys(out.properties);
    out.additionalProperties = false;
  }
  return out;
}

/** Finds the first balanced top-level JSON object or array in `text`. */
function sliceBalanced(text: string): string | null {
  const start = text.search(/[[{]/);
  if (start < 0) return null;
  const stack: string[] = [];
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{" || ch === "[") stack.push(ch === "{" ? "}" : "]");
    else if (ch === "}" || ch === "]") {
      stack.pop();
      if (stack.length === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

/**
 * Best-effort recovery of a JSON value from model text: strips code fences and
 * prose around the JSON, and removes trailing commas. Returns `undefined` when
 * nothing parseable is found.
 */
export function extractJSON(text: string): unknown {
  const attempts: string[] = [];
  const trimmed = text.trim();
  attempts.push(trimmed);
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  if (fenced?.[1]) attempts.push(fenced[1].trim());
  const balanced = sliceBalanced(trimmed);
  if (balanced) attempts.push(balanced);

  for (const candidate of attempts) {
    for (const variant of [candidate, candidate.replace(/,\s*([}\]])/g, "$1")]) {
      try {
        return JSON.parse(variant);
      } catch {
        // try the next variant
      }
    }
  }
  return undefined;
}

export type ParseResult<T> = { ok: true; data: T } | { ok: false; issues: string };

/** Extracts and validates JSON; on failure returns a compact issue list for feedback. */
export function parseWithSchema<S extends z.ZodType>(
  schema: S,
  text: string,
): ParseResult<z.infer<S>> {
  const value = extractJSON(text);
  if (value === undefined) return { ok: false, issues: "The response was not valid JSON." };
  const result = schema.safeParse(value);
  if (result.success) return { ok: true, data: result.data };
  const issues = result.error.issues
    .slice(0, 12)
    .map((issue) => `- ${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("\n");
  return { ok: false, issues };
}
