import { describe, expect, it } from "vitest";
import {
  describeError,
  errorFromStatus,
  extractErrorMessage,
  networkError,
  redactSecrets,
} from "./errors";

describe("errorFromStatus", () => {
  it.each([
    [401, "auth"],
    [403, "auth"],
    [429, "rate_limit"],
    [404, "bad_request"],
    [400, "bad_request"],
    [503, "server"],
  ] as const)("maps %i to %s", (status, kind) => {
    expect(errorFromStatus("openai", status).kind).toBe(kind);
  });

  it("includes the provider's message for bad requests", () => {
    const err = errorFromStatus(
      "openai",
      400,
      JSON.stringify({ error: { message: "Unknown model" } }),
    );
    expect(err.message).toContain("Unknown model");
  });

  it("gives an Ollama-specific hint for missing models", () => {
    expect(errorFromStatus("ollama", 404).hint).toContain("ollama pull");
  });
});

describe("networkError", () => {
  it("explains OLLAMA_ORIGINS for Ollama", () => {
    const err = networkError("ollama", "http://localhost:11434");
    expect(err.kind).toBe("cors");
    expect(err.hint).toContain("OLLAMA_ORIGINS");
  });
  it("is a plain network error for cloud providers", () => {
    expect(networkError("anthropic").kind).toBe("network");
  });
});

describe("helpers", () => {
  it("extracts messages from common error bodies", () => {
    expect(extractErrorMessage('{"error":"bad"}')).toBe("bad");
    expect(extractErrorMessage('{"message":"nope"}')).toBe("nope");
    expect(extractErrorMessage("plain text")).toBe("plain text");
  });
  it("describes unknown errors", () => {
    expect(describeError(new Error("x")).title).toBe("x");
    expect(describeError(42).title).toBe("Something went wrong.");
  });
});

describe("redactSecrets", () => {
  it("masks API keys and bearer tokens echoed back by providers", () => {
    const out = redactSecrets(
      "Incorrect API key provided: sk-proj-abcDEF123456. Header Bearer eyJhbGciOi.xyz123 and AIzaSyA1234567890abcdefghijk, url ?key=secret123&x=1",
    );
    expect(out).not.toMatch(/sk-proj-abc|eyJhbGciOi|AIzaSyA123|secret123/);
    expect(out).toContain("[redacted key]");
    expect(out).toContain("x=1");
  });

  it("is applied to provider error bodies shown in the UI", () => {
    const err = errorFromStatus(
      "openrouter",
      400,
      JSON.stringify({ error: { message: "bad key sk-or-v1-0123456789abcdef" } }),
    );
    expect(err.message).not.toContain("sk-or-v1-0123456789abcdef");
  });

  it("treats Gemini's 400 'API key not valid' as an auth error", () => {
    const body = JSON.stringify({
      error: { code: 400, message: "API key not valid. Please pass a valid API key." },
    });
    expect(errorFromStatus("gemini", 400, body).kind).toBe("auth");
  });
});
