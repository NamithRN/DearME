import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  deriveKekFromPassword, deriveKekFromPrf, fromB64, generateDek, newKdf, randomBytes, toB64, unwrapDek, wrapDek,
  type KdfParams, type Sealed,
} from "@/lib/crypto";
import * as db from "@/lib/db";
import { assertWithPrf, registerPasskey } from "@/lib/webauthn";
import { COLLECTIONS } from "@/types";
import { useApp } from "./AppContext";

export interface PasskeyRecord {
  id: string;
  label: string;
  createdAt: number;
  lastUsedAt?: number;
  publicKey: string | null;
  alg: number;
  transports: string[];
  attachment: string | null;
  wrapped: Sealed;
}

export interface VaultMeta {
  version: 1;
  createdAt: number;
  kdf: KdfParams;
  wrapped: Sealed;
  prfSalt: string;
  passkeys: PasskeyRecord[];
}

export type VaultStatus = "loading" | "setup" | "locked" | "unlocked";

interface AuthCtx {
  status: VaultStatus;
  dek: CryptoKey | null;
  meta: VaultMeta | null;
  setup: (password: string) => Promise<void>;
  unlock: (password: string) => Promise<void>;
  unlockWithPasskey: () => Promise<void>;
  lock: (reason?: string) => void;
  changePassword: (current: string, next: string) => Promise<void>;
  addPasskey: (label: string, external: boolean) => Promise<void>;
  removePasskey: (id: string) => Promise<void>;
  verifyPassword: (password: string) => Promise<boolean>;
  exportBackup: () => Promise<string>;
  restoreBackup: (json: string) => Promise<void>;
  wipe: () => Promise<void>;
  lockReason: string | null;
}

const Ctx = createContext<AuthCtx | null>(null);
export const useAuth = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth outside provider");
  return c;
};

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const isSealed = (v: unknown): v is Sealed => isObj(v) && typeof v.iv === "string" && typeof v.ct === "string";

export function validateMeta(v: unknown): v is VaultMeta {
  if (!isObj(v) || v.version !== 1 || !isObj(v.kdf) || !isSealed(v.wrapped) || typeof v.prfSalt !== "string" || !Array.isArray(v.passkeys)) return false;
  const k = v.kdf;
  return k.name === "PBKDF2" && k.hash === "SHA-256" && typeof k.iterations === "number" && k.iterations >= 100_000 && k.iterations <= 10_000_000 && typeof k.salt === "string";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { settings } = useApp();
  const [status, setStatus] = useState<VaultStatus>("loading");
  const [dek, setDek] = useState<CryptoKey | null>(null);
  const [meta, setMeta] = useState<VaultMeta | null>(null);
  const [lockReason, setLockReason] = useState<string | null>(null);
  const failures = useRef({ count: 0, until: 0 });
  const lastActivity = useRef(Date.now());

  useEffect(() => {
    db.getMeta<VaultMeta>("vault")
      .then((m) => {
        if (m && validateMeta(m)) {
          setMeta(m);
          setStatus("locked");
        } else setStatus("setup");
      })
      .catch(() => setStatus("setup"));
  }, []);

  const saveMeta = useCallback(async (m: VaultMeta) => {
    await db.setMeta("vault", m);
    setMeta(m);
  }, []);

  const guard = () => {
    const wait = failures.current.until - Date.now();
    if (wait > 0) throw new Error(`Too many failed attempts. Try again in ${Math.ceil(wait / 1000)}s.`);
  };
  const fail = () => {
    const f = failures.current;
    f.count++;
    if (f.count >= 3) f.until = Date.now() + Math.min(30_000, 1000 * 2 ** (f.count - 3));
  };

  const setup = useCallback(async (password: string) => {
    const kdf = newKdf();
    const kek = await deriveKekFromPassword(password, kdf);
    const key = await generateDek();
    const m: VaultMeta = { version: 1, createdAt: Date.now(), kdf, wrapped: await wrapDek(kek, key), prfSalt: toB64(randomBytes(32)), passkeys: [] };
    await saveMeta(m);
    setDek(key);
    setLockReason(null);
    setStatus("unlocked");
  }, [saveMeta]);

  const unlock = useCallback(async (password: string) => {
    if (!meta) throw new Error("Vault not initialised.");
    guard();
    try {
      const kek = await deriveKekFromPassword(password, meta.kdf);
      const key = await unwrapDek(kek, meta.wrapped);
      failures.current = { count: 0, until: 0 };
      setDek(key);
      setLockReason(null);
      lastActivity.current = Date.now();
      setStatus("unlocked");
    } catch {
      fail();
      throw new Error("Incorrect master password.");
    }
  }, [meta]);

  const unlockWithPasskey = useCallback(async () => {
    if (!meta || !meta.passkeys.length) throw new Error("No passkeys registered.");
    const res = await assertWithPrf(meta.passkeys, fromB64(meta.prfSalt));
    const rec = meta.passkeys.find((p) => p.id === res.id)!;
    let key: CryptoKey;
    try {
      key = await unwrapDek(await deriveKekFromPrf(res.prfOutput), rec.wrapped);
    } catch {
      throw new Error("This passkey could not decrypt the vault key. Use your master password.");
    }
    await saveMeta({ ...meta, passkeys: meta.passkeys.map((p) => (p.id === rec.id ? { ...p, lastUsedAt: Date.now() } : p)) });
    setDek(key);
    setLockReason(null);
    lastActivity.current = Date.now();
    setStatus("unlocked");
  }, [meta, saveMeta]);

  const lock = useCallback((reason?: string) => {
    setDek(null);
    setLockReason(reason ?? null);
    setStatus((s) => (s === "unlocked" ? "locked" : s));
  }, []);

  const verifyPassword = useCallback(async (password: string) => {
    if (!meta) return false;
    try {
      await unwrapDek(await deriveKekFromPassword(password, meta.kdf), meta.wrapped);
      return true;
    } catch {
      return false;
    }
  }, [meta]);

  const changePassword = useCallback(async (current: string, next: string) => {
    if (!meta || !dek) throw new Error("Vault is locked.");
    if (!(await verifyPassword(current))) throw new Error("Current master password is incorrect.");
    const kdf = newKdf();
    const kek = await deriveKekFromPassword(next, kdf);
    await saveMeta({ ...meta, kdf, wrapped: await wrapDek(kek, dek) });
  }, [meta, dek, verifyPassword, saveMeta]);

  const addPasskey = useCallback(async (label: string, external: boolean) => {
    if (!meta || !dek) throw new Error("Vault is locked.");
    const created = await registerPasskey(label, fromB64(meta.prfSalt), meta.passkeys.map((p) => p.id), external);
    const wrapped = await wrapDek(await deriveKekFromPrf(created.prfOutput), dek);
    const rec: PasskeyRecord = {
      id: created.id, label, createdAt: Date.now(), publicKey: created.publicKey, alg: created.alg,
      transports: created.transports, attachment: created.attachment, wrapped,
    };
    await saveMeta({ ...meta, passkeys: [...meta.passkeys, rec] });
  }, [meta, dek, saveMeta]);

  const removePasskey = useCallback(async (id: string) => {
    if (!meta) return;
    await saveMeta({ ...meta, passkeys: meta.passkeys.filter((p) => p.id !== id) });
  }, [meta, saveMeta]);

  const exportBackup = useCallback(async () => {
    const m = await db.getMeta<VaultMeta>("vault");
    if (!m) throw new Error("Nothing to export.");
    const items = await db.getAllItems();
    return JSON.stringify({ app: "DearME", format: 1, exportedAt: new Date().toISOString(), vault: m, items }, null, 2);
  }, []);

  const restoreBackup = useCallback(async (json: string) => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(json);
    } catch {
      throw new Error("This file is not valid JSON.");
    }
    if (!isObj(parsed) || parsed.app !== "DearME" || parsed.format !== 1 || !validateMeta(parsed.vault) || !Array.isArray(parsed.items)) throw new Error("This is not a valid DearME backup.");
    const items: db.StoredItem[] = [];
    for (const it of parsed.items) {
      if (!isObj(it) || typeof it.id !== "string" || typeof it.collection !== "string" || !(COLLECTIONS as string[]).includes(it.collection) || !isSealed(it)) throw new Error("Backup contains a malformed record.");
      items.push({ id: it.id, collection: it.collection, iv: it.iv as string, ct: it.ct as string, updatedAt: typeof it.updatedAt === "number" ? it.updatedAt : Date.now() });
    }
    await db.replaceAll([{ key: "vault", value: parsed.vault }], items);
    setMeta(parsed.vault);
    setDek(null);
    setLockReason("Backup restored. Unlock with the master password the backup was created with.");
    setStatus("locked");
  }, []);

  const wipe = useCallback(async () => {
    await db.clearAll();
    localStorage.clear();
    sessionStorage.clear();
    setDek(null);
    setMeta(null);
    setStatus("setup");
  }, []);

  // Inactivity auto-lock
  useEffect(() => {
    if (status !== "unlocked" || settings.autoLockMinutes <= 0) return;
    const bump = () => { lastActivity.current = Date.now(); };
    const evts = ["pointerdown", "keydown", "mousemove", "touchstart", "scroll", "wheel"] as const;
    evts.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    lastActivity.current = Date.now();
    const t = window.setInterval(() => {
      if (Date.now() - lastActivity.current >= settings.autoLockMinutes * 60_000) lock("Locked after inactivity.");
    }, 5000);
    return () => {
      evts.forEach((e) => window.removeEventListener(e, bump));
      window.clearInterval(t);
    };
  }, [status, settings.autoLockMinutes, lock]);

  const value = useMemo<AuthCtx>(
    () => ({ status, dek, meta, setup, unlock, unlockWithPasskey, lock, changePassword, addPasskey, removePasskey, verifyPassword, exportBackup, restoreBackup, wipe, lockReason }),
    [status, dek, meta, setup, unlock, unlockWithPasskey, lock, changePassword, addPasskey, removePasskey, verifyPassword, exportBackup, restoreBackup, wipe, lockReason]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
