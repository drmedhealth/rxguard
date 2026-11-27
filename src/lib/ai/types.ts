import type { Effort, ProviderId } from "@/domain/schemas";
import type { z } from "zod";

export type ChatRole = "system" | "user" | "assistant";

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export type ImageMediaType = "image/jpeg" | "image/png" | "image/webp" | "image/gif";

/** An image attached to the final user message, as bare base64 (no data: prefix). */
export interface ImageInput {
  mediaType: ImageMediaType;
  base64: string;
}

export interface CallOptions {
  signal?: AbortSignal;
  /** Name for the JSON schema (some providers require one). */
  schemaName?: string;
  maxTokens?: number;
}

export interface ProviderConfig {
  provider: ProviderId;
  apiKey: string;
  model: string;
  /** Used by Ollama (and overridable for OpenAI-compatible endpoints). */
  baseUrl?: string;
  effort?: Effort;
}

/** A JSON Schema object as sent to providers. */
export type JSONSchema = Record<string, unknown>;

/**
 * Low-level adapter implemented once per provider. Adapters only move bytes:
 * JSON repair, validation and retry-with-feedback live in `createProvider`.
 */
export interface ProviderAdapter {
  /** Returns the raw text of a response constrained to `jsonSchema`. */
  completeJSON(
    jsonSchema: JSONSchema,
    messages: ChatMessage[],
    images: ImageInput[],
    options: CallOptions,
  ): Promise<string>;
  streamText(
    messages: ChatMessage[],
    images: ImageInput[],
    options: CallOptions,
  ): AsyncIterable<string>;
}

/** The public interface every part of the app uses. */
export interface LLMProvider {
  readonly id: ProviderId;
  readonly model: string;
  generateJSON<S extends z.ZodType>(
    schema: S,
    messages: ChatMessage[],
    images?: ImageInput[],
    options?: CallOptions,
  ): Promise<z.infer<S>>;
  streamText(
    messages: ChatMessage[],
    images?: ImageInput[],
    options?: CallOptions,
  ): AsyncIterable<string>;
}
