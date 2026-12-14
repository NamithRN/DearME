/**
 * DearME cryptography layer (Web Crypto API only — no third-party crypto).
 *
 * Key hierarchy
 *   master password ──PBKDF2-SHA256 (600k iters, 16-byte random salt)──► KEK (AES-256-GCM)
 *   KEK  ── encrypts ──► DEK  (random 256-bit AES-GCM data key, generated once at setup)
 *   DEK  ── encrypts ──► every record (fresh random 96-bit nonce per write, AAD = "collection:id")
 *   Passkey PRF output ──HKDF-SHA256──► passkey KEK ── encrypts ──► DEK (one copy per passkey)
 *
 * Changing the master password only re-wraps the DEK; data is not re-encrypted.
 */

export const PBKDF2_ITERATIONS = 600_000;

const enc = new TextEncoder();
const dec = new TextDecoder();
const bs = (u: Uint8Array) => u as unknown as BufferSource;

export function randomBytes(n: number): Uint8Array {
  const out = new Uint8Array(n);
  crypto.getRandomValues(out);
  return out;
}

export function toB64(data: ArrayBuffer | Uint8Array): string {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export function fromB64(s: string): Uint8Array {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function toB64Url(data: ArrayBuffer | Uint8Array): string {
  return toB64(data).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export interface Sealed {
  iv: string;
  ct: string;
}

export interface KdfParams {
  name: "PBKDF2";
  hash: "SHA-256";
  iterations: number;
  salt: string;
}

export async function deriveKekFromPassword(password: string, kdf: KdfParams): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", bs(enc.encode(password.normalize("NFKC"))), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: kdf.hash, iterations: kdf.iterations, salt: bs(fromB64(kdf.salt)) },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function deriveKekFromPrf(prfOutput: Uint8Array): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", bs(prfOutput), "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: bs(new Uint8Array(32)), info: bs(enc.encode("DearME passkey wrap v1")) },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export function newKdf(): KdfParams {
  return { name: "PBKDF2", hash: "SHA-256", iterations: PBKDF2_ITERATIONS, salt: toB64(randomBytes(16)) };
}

export async function generateDek(): Promise<CryptoKey> {
  // extractable so it can be re-wrapped for password changes / passkeys; it only ever lives in memory.
  return crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
}

export async function importDek(raw: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", bs(raw), { name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
}

export async function sealBytes(key: CryptoKey, data: Uint8Array, aad?: string): Promise<Sealed> {
  const iv = randomBytes(12);
  const params: AesGcmParams = { name: "AES-GCM", iv: bs(iv) };
  if (aad) params.additionalData = bs(enc.encode(aad));
  const ct = await crypto.subtle.encrypt(params, key, bs(data));
  return { iv: toB64(iv), ct: toB64(ct) };
}

export async function openBytes(key: CryptoKey, sealed: Sealed, aad?: string): Promise<Uint8Array> {
  const params: AesGcmParams = { name: "AES-GCM", iv: bs(fromB64(sealed.iv)) };
  if (aad) params.additionalData = bs(enc.encode(aad));
  return new Uint8Array(await crypto.subtle.decrypt(params, key, bs(fromB64(sealed.ct))));
}

export async function sealJson(key: CryptoKey, value: unknown, aad?: string): Promise<Sealed> {
  return sealBytes(key, enc.encode(JSON.stringify(value)), aad);
}

export async function openJson<T>(key: CryptoKey, sealed: Sealed, aad?: string): Promise<T> {
  return JSON.parse(dec.decode(await openBytes(key, sealed, aad))) as T;
}

export async function wrapDek(kek: CryptoKey, dek: CryptoKey): Promise<Sealed> {
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", dek));
  const sealed = await sealBytes(kek, raw, "dearme:dek");
  raw.fill(0);
  return sealed;
}

export async function unwrapDek(kek: CryptoKey, sealed: Sealed): Promise<CryptoKey> {
  const raw = await openBytes(kek, sealed, "dearme:dek");
  const key = await importDek(raw);
  raw.fill(0);
  return key;
}

export async function sha256(data: Uint8Array | string): Promise<Uint8Array> {
  const bytes = typeof data === "string" ? enc.encode(data) : data;
  return new Uint8Array(await crypto.subtle.digest("SHA-256", bs(bytes)));
}
