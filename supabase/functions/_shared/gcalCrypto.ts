// AES-GCM encryption helpers for Google OAuth tokens at rest.
// Uses GCAL_TOKEN_ENC_KEY (64 hex chars = 32 bytes) as the symmetric key.
// Output bytea layout: [12-byte IV][ciphertext+authTag].

const HEX_KEY = Deno.env.get("GCAL_TOKEN_ENC_KEY") ?? "";

function hexToBytes(hex: string): Uint8Array {
  if (hex.length !== 64) throw new Error("GCAL_TOKEN_ENC_KEY must be 64 hex chars (32 bytes)");
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

let cachedKey: CryptoKey | null = null;
async function getKey(): Promise<CryptoKey> {
  if (cachedKey) return cachedKey;
  const raw = hexToBytes(HEX_KEY);
  cachedKey = await crypto.subtle.importKey("raw", raw.buffer as ArrayBuffer, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
  return cachedKey;
}

export async function encryptToken(plaintext: string): Promise<Uint8Array> {
  const key = await getKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(plaintext));
  const out = new Uint8Array(iv.length + ct.byteLength);
  out.set(iv, 0);
  out.set(new Uint8Array(ct), iv.length);
  return out;
}

export async function decryptToken(blob: Uint8Array): Promise<string> {
  const key = await getKey();
  const iv = blob.slice(0, 12);
  const ct = blob.slice(12);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
  return new TextDecoder().decode(pt);
}

/** Postgres bytea (\x...) hex string -> Uint8Array. */
export function pgByteaToBytes(s: string): Uint8Array {
  const hex = s.startsWith("\\x") ? s.slice(2) : s;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}
