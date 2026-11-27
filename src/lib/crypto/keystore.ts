/**
 * BYOK key storage.
 *
 * API keys never leave the browser. Each key is encrypted with AES-GCM (256-bit)
 * using a device key that is generated locally, marked non-extractable and kept
 * in IndexedDB. Only the ciphertext envelopes live in localStorage, so a copied
 * localStorage dump alone cannot be decrypted.
 *
 * This protects against casual disclosure (exported storage, screenshots of dev
 * tools, sync of localStorage). It cannot protect against script running inside
 * this origin (XSS, malicious extensions), which could call `loadApiKey` itself.
 */
import { type ProviderId, ProviderIdSchema } from "@/domain/schemas";
import { idbDelete, idbGet, idbSet } from "@/lib/storage/idb";
import { z } from "zod";

export const KEYS_STORAGE_KEY = "rxguard.keys.v1";
const DEVICE_KEY_ID = "device-key-v1";

const EnvelopeSchema = z.object({ v: z.literal(1), iv: z.string(), ct: z.string() });
export type Envelope = z.infer<typeof EnvelopeSchema>;
const VaultSchema = z.partialRecord(ProviderIdSchema, EnvelopeSchema);
type Vault = z.infer<typeof VaultSchema>;

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

let creatingDeviceKey: Promise<CryptoKey> | null = null;

async function createDeviceKey(): Promise<CryptoKey> {
  // Re-check inside the serialised section: another caller may have just stored one.
  const existing = await idbGet<CryptoKey>("keys", DEVICE_KEY_ID);
  if (existing) return existing;
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, [
    "encrypt",
    "decrypt",
  ]);
  await idbSet("keys", DEVICE_KEY_ID, key);
  return key;
}

/**
 * Key creation is serialised so concurrent first-time callers share one key.
 * Without this, two parallel saves could each generate a key and the second
 * would overwrite the first, leaving the first envelope undecryptable.
 */
async function getDeviceKey(): Promise<CryptoKey> {
  const existing = await idbGet<CryptoKey>("keys", DEVICE_KEY_ID);
  if (existing) return existing;
  creatingDeviceKey ??= createDeviceKey().finally(() => {
    creatingDeviceKey = null;
  });
  return creatingDeviceKey;
}

export async function encryptSecret(plaintext: string): Promise<Envelope> {
  const key = await getDeviceKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(plaintext),
  );
  return { v: 1, iv: toBase64(iv), ct: toBase64(new Uint8Array(ciphertext)) };
}

export async function decryptSecret(envelope: Envelope): Promise<string> {
  const key = await getDeviceKey();
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64(envelope.iv) },
    key,
    fromBase64(envelope.ct),
  );
  return new TextDecoder().decode(plaintext);
}

function readVault(): Vault {
  try {
    const raw = localStorage.getItem(KEYS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = VaultSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

function writeVault(vault: Vault): void {
  localStorage.setItem(KEYS_STORAGE_KEY, JSON.stringify(vault));
}

export async function saveApiKey(provider: ProviderId, apiKey: string): Promise<void> {
  const trimmed = apiKey.trim();
  // Encrypt first, then read-modify-write synchronously so concurrent saves for
  // different providers cannot overwrite each other's envelopes.
  const envelope = trimmed ? await encryptSecret(trimmed) : null;
  const vault = readVault();
  if (envelope) vault[provider] = envelope;
  else delete vault[provider];
  writeVault(vault);
}

/** Returns the decrypted key, or null if none is stored or it cannot be decrypted. */
export async function loadApiKey(provider: ProviderId): Promise<string | null> {
  const envelope = readVault()[provider];
  if (!envelope) return null;
  try {
    return await decryptSecret(envelope);
  } catch {
    // The device key was cleared or rotated: the envelope is unrecoverable.
    return null;
  }
}

export function listStoredProviders(): ProviderId[] {
  return Object.keys(readVault()).filter(
    (id): id is ProviderId => ProviderIdSchema.safeParse(id).success,
  );
}

/** Removes every stored key and destroys the device key. */
export async function clearAllKeys(): Promise<void> {
  localStorage.removeItem(KEYS_STORAGE_KEY);
  await idbDelete("keys", DEVICE_KEY_ID);
}
