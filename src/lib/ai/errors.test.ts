import { describe, expect, it } from "vitest";
import { describeError, errorFromStatus, extractErrorMessage, networkError } from "./errors";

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
