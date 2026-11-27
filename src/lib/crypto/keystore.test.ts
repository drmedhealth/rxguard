import { idbDelete, idbGet } from "@/lib/storage/idb";
import { beforeEach, describe, expect, it } from "vitest";
import {
  clearAllKeys,
  decryptSecret,
  encryptSecret,
  KEYS_STORAGE_KEY,
  listStoredProviders,
  loadApiKey,
  saveApiKey,
} from "./keystore";

beforeEach(async () => {
  await clearAllKeys();
});

describe("keystore", () => {
  it("round-trips a secret with a random IV", async () => {
    const a = await encryptSecret("sk-test-123");
    const b = await encryptSecret("sk-test-123");
    expect(a.iv).not.toBe(b.iv);
    expect(a.ct).not.toContain("sk-test");
    await expect(decryptSecret(a)).resolves.toBe("sk-test-123");
  });

  it("never stores the plaintext key in localStorage", async () => {
    await saveApiKey("anthropic", "  sk-ant-secret  ");
    const raw = localStorage.getItem(KEYS_STORAGE_KEY) ?? "";
    expect(raw).not.toContain("sk-ant-secret");
    await expect(loadApiKey("anthropic")).resolves.toBe("sk-ant-secret");
    expect(listStoredProviders()).toEqual(["anthropic"]);
  });

  it("removes a key when saved empty", async () => {
    await saveApiKey("openai", "sk-1");
    await saveApiKey("openai", "");
    await expect(loadApiKey("openai")).resolves.toBeNull();
    expect(listStoredProviders()).toEqual([]);
  });

  it("cannot decrypt once the device key is gone", async () => {
    await saveApiKey("gemini", "AIza-key");
    await idbDelete("keys", "device-key-v1");
    await expect(loadApiKey("gemini")).resolves.toBeNull();
  });

  it("clears everything", async () => {
    await saveApiKey("anthropic", "a");
    await saveApiKey("openrouter", "b");
    await clearAllKeys();
    expect(localStorage.getItem(KEYS_STORAGE_KEY)).toBeNull();
    await expect(loadApiKey("anthropic")).resolves.toBeNull();
  });

  it("keeps every key when several are saved concurrently on first use", async () => {
    await Promise.all([
      saveApiKey("anthropic", "sk-ant-1"),
      saveApiKey("openai", "sk-oai-2"),
      saveApiKey("gemini", "AIza-3"),
    ]);
    expect(listStoredProviders().sort()).toEqual(["anthropic", "gemini", "openai"]);
    await expect(loadApiKey("anthropic")).resolves.toBe("sk-ant-1");
    await expect(loadApiKey("openai")).resolves.toBe("sk-oai-2");
    await expect(loadApiKey("gemini")).resolves.toBe("AIza-3");
  });

  it("uses a non-extractable AES-GCM device key", async () => {
    await saveApiKey("anthropic", "sk-ant-x");
    const key = await idbGet<CryptoKey>("keys", "device-key-v1");
    expect(key?.extractable).toBe(false);
    expect(key?.algorithm).toMatchObject({ name: "AES-GCM", length: 256 });
  });

  it("ignores corrupted vault data", async () => {
    localStorage.setItem(KEYS_STORAGE_KEY, "{not json");
    expect(listStoredProviders()).toEqual([]);
    await expect(loadApiKey("anthropic")).resolves.toBeNull();
  });
});
