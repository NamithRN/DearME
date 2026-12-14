/**
 * WebAuthn passkey helpers for a local-first app.
 *
 * HONESTY NOTE: DearME has no server, so there is no remote relying party. Challenges are generated
 * locally with crypto.getRandomValues and assertions are verified locally (origin, rpIdHash, user-
 * verification flag, challenge and signature against the stored public key). The *security* of passkey
 * unlock does not rely on that check: the vault key is wrapped with a key derived from the
 * authenticator's WebAuthn PRF (hmac-secret) output, which only the authenticator can reproduce after
 * user verification. Authenticators/browsers without PRF support cannot be used to unlock the vault.
 * Windows Hello is used only when the browser exposes it as a platform authenticator.
 */
import { fromB64, randomBytes, sha256, toB64, toB64Url } from "./crypto";

const bs = (u: Uint8Array) => u as unknown as BufferSource;

export function webAuthnSupported(): boolean {
  return typeof window !== "undefined" && window.isSecureContext && "PublicKeyCredential" in window && !!navigator.credentials;
}

export async function platformAuthenticatorAvailable(): Promise<boolean> {
  try {
    if (!webAuthnSupported()) return false;
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export class PrfUnsupportedError extends Error {
  constructor() {
    super("This authenticator or browser does not support the WebAuthn PRF extension, so it cannot unlock the vault's encryption key. Try a different security key, browser or device.");
    this.name = "PrfUnsupportedError";
  }
}

export interface NewPasskey {
  id: string;
  publicKey: string | null;
  alg: number;
  transports: string[];
  attachment: string | null;
  prfOutput: Uint8Array;
}

function rpId() {
  return window.location.hostname;
}

function parseClientData(buf: ArrayBuffer, expectedType: string, challenge: Uint8Array) {
  const data = JSON.parse(new TextDecoder().decode(buf)) as { type: string; challenge: string; origin: string };
  if (data.type !== expectedType) throw new Error("Unexpected WebAuthn response type.");
  if (data.challenge !== toB64Url(challenge)) throw new Error("WebAuthn challenge mismatch.");
  if (data.origin !== window.location.origin) throw new Error("WebAuthn origin mismatch.");
}

function derToRaw(der: Uint8Array, size = 32): Uint8Array {
  let o = 2;
  if (der[1] & 0x80) o += der[1] & 0x7f;
  const read = () => {
    if (der[o++] !== 0x02) throw new Error("Bad signature encoding");
    let len = der[o++];
    let v = der.slice(o, o + len);
    o += len;
    while (v.length > size && v[0] === 0) v = v.slice(1);
    const out = new Uint8Array(size);
    out.set(v, size - v.length);
    return out;
  };
  const r = read();
  const s = read();
  const out = new Uint8Array(size * 2);
  out.set(r, 0);
  out.set(s, size);
  return out;
}

async function verifyAssertion(resp: AuthenticatorAssertionResponse, challenge: Uint8Array, publicKeyB64: string, alg: number) {
  parseClientData(resp.clientDataJSON, "webauthn.get", challenge);
  const authData = new Uint8Array(resp.authenticatorData);
  const expectedRp = await sha256(rpId());
  for (let i = 0; i < 32; i++) if (authData[i] !== expectedRp[i]) throw new Error("Relying party ID mismatch.");
  const flags = authData[32];
  if (!(flags & 0x01)) throw new Error("User presence was not confirmed.");
  if (!(flags & 0x04)) throw new Error("User verification (PIN/biometric) was not performed.");
  const clientHash = await sha256(new Uint8Array(resp.clientDataJSON));
  const signed = new Uint8Array(authData.length + clientHash.length);
  signed.set(authData, 0);
  signed.set(clientHash, authData.length);
  const spki = fromB64(publicKeyB64);
  const sig = new Uint8Array(resp.signature);
  let ok = false;
  if (alg === -7) {
    const key = await crypto.subtle.importKey("spki", bs(spki), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, bs(derToRaw(sig)), bs(signed));
  } else if (alg === -257) {
    const key = await crypto.subtle.importKey("spki", bs(spki), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, bs(sig), bs(signed));
  } else {
    throw new Error("Unsupported passkey algorithm.");
  }
  if (!ok) throw new Error("Passkey signature verification failed.");
}

function prfFirst(cred: PublicKeyCredential): Uint8Array | null {
  const ext = cred.getClientExtensionResults() as { prf?: { enabled?: boolean; results?: { first?: ArrayBuffer } } };
  const first = ext.prf?.results?.first;
  return first ? new Uint8Array(first) : null;
}

/** Register a passkey. Requires user verification and the PRF extension. */
export async function registerPasskey(label: string, prfSalt: Uint8Array, existingIds: string[], preferExternal: boolean): Promise<NewPasskey> {
  if (!webAuthnSupported()) throw new Error("Passkeys need a secure context (HTTPS or localhost) and a WebAuthn-capable browser.");
  const challenge = randomBytes(32);
  const cred = (await navigator.credentials.create({
    publicKey: {
      challenge: bs(challenge),
      rp: { name: "DearME", id: rpId() },
      user: { id: bs(randomBytes(16)), name: `dearme-${label}`.slice(0, 60), displayName: `DearME – ${label}`.slice(0, 60) },
      pubKeyCredParams: [
        { type: "public-key", alg: -7 },
        { type: "public-key", alg: -257 },
      ],
      authenticatorSelection: {
        userVerification: "required",
        residentKey: "preferred",
        ...(preferExternal ? { authenticatorAttachment: "cross-platform" as const } : {}),
      },
      excludeCredentials: existingIds.map((id) => ({ type: "public-key" as const, id: bs(fromB64(id)) })),
      attestation: "none",
      timeout: 120_000,
      extensions: { prf: { eval: { first: bs(prfSalt) } } } as AuthenticationExtensionsClientInputs,
    },
  })) as PublicKeyCredential | null;
  if (!cred) throw new Error("Passkey registration was cancelled.");
  const resp = cred.response as AuthenticatorAttestationResponse;
  parseClientData(resp.clientDataJSON, "webauthn.create", challenge);
  const ext = cred.getClientExtensionResults() as { prf?: { enabled?: boolean } };
  if (!ext.prf?.enabled && !prfFirst(cred)) throw new PrfUnsupportedError();

  const pk = resp.getPublicKey?.();
  const alg = resp.getPublicKeyAlgorithm?.() ?? -7;
  const id = toB64Url(cred.rawId);
  let prfOutput = prfFirst(cred);
  let publicKey = pk ? toB64(pk) : null;
  if (!prfOutput) {
    // Some authenticators only return PRF output on an assertion; ask once more (second touch/verification).
    const res = await assertWithPrf([{ id, publicKey, alg }], prfSalt);
    prfOutput = res.prfOutput;
  }
  return {
    id,
    publicKey,
    alg,
    transports: resp.getTransports?.() ?? [],
    attachment: cred.authenticatorAttachment ?? null,
    prfOutput,
  };
}

export interface CredRef {
  id: string;
  publicKey: string | null;
  alg: number;
}

/** Authenticate with one of the registered passkeys and return the PRF secret. */
export async function assertWithPrf(creds: CredRef[], prfSalt: Uint8Array): Promise<{ id: string; prfOutput: Uint8Array }> {
  if (!webAuthnSupported()) throw new Error("Passkeys are not available in this context.");
  const challenge = randomBytes(32);
  const cred = (await navigator.credentials.get({
    publicKey: {
      challenge: bs(challenge),
      rpId: rpId(),
      allowCredentials: creds.map((c) => ({ type: "public-key" as const, id: bs(fromB64(c.id)) })),
      userVerification: "required",
      timeout: 120_000,
      extensions: { prf: { eval: { first: bs(prfSalt) } } } as AuthenticationExtensionsClientInputs,
    },
  })) as PublicKeyCredential | null;
  if (!cred) throw new Error("Passkey authentication was cancelled.");
  const id = toB64Url(cred.rawId);
  const ref = creds.find((c) => c.id === id);
  if (!ref) throw new Error("Unknown passkey.");
  const resp = cred.response as AuthenticatorAssertionResponse;
  if (ref.publicKey) await verifyAssertion(resp, challenge, ref.publicKey, ref.alg);
  else parseClientData(resp.clientDataJSON, "webauthn.get", challenge);
  const prfOutput = prfFirst(cred);
  if (!prfOutput) throw new PrfUnsupportedError();
  return { id, prfOutput };
}
