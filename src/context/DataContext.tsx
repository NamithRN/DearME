import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { openJson, sealJson } from "@/lib/crypto";
import * as db from "@/lib/db";
import { uid } from "@/lib/utils";
import { COLLECTIONS, type CollectionMap, type CollectionName } from "@/types";
import { useAuth } from "./AuthContext";

type Store = { [K in CollectionName]: CollectionMap[K][] };
const empty = (): Store => Object.fromEntries(COLLECTIONS.map((c) => [c, []])) as unknown as Store;

type Input<K extends CollectionName> = Partial<CollectionMap[K]> & Record<string, unknown>;

interface DataCtx {
  ready: boolean;
  corrupt: number;
  store: Store;
  save: <K extends CollectionName>(c: K, value: Input<K>) => Promise<CollectionMap[K]>;
  remove: (c: CollectionName, id: string) => Promise<void>;
  /** Marks an item as recently accessed without bumping its updatedAt. */
  touch: (c: CollectionName, id: string) => void;
}

const Ctx = createContext<DataCtx | null>(null);
export const useData = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useData outside provider");
  return c;
};

export function useCollection<K extends CollectionName>(name: K) {
  const { store, save, remove, touch } = useData();
  return {
    items: store[name] as CollectionMap[K][],
    save: (v: Input<K>) => save(name, v),
    remove: (id: string) => remove(name, id),
    touch: (id: string) => touch(name, id),
  };
}

export function DataProvider({ children }: { children: ReactNode }) {
  const { dek, status } = useAuth();
  const [store, setStore] = useState<Store>(empty);
  const [ready, setReady] = useState(false);
  const [corrupt, setCorrupt] = useState(0);
  const storeRef = useRef(store);
  storeRef.current = store;

  useEffect(() => {
    let cancelled = false;
    if (!dek) {
      setStore(empty());
      setReady(false);
      return;
    }
    (async () => {
      const rows = await db.getAllItems();
      const next = empty();
      let bad = 0;
      await Promise.all(
        rows.map(async (r) => {
          try {
            const v = await openJson<CollectionMap[CollectionName]>(dek, r, `${r.collection}:${r.id}`);
            (next[r.collection as CollectionName] as unknown[]).push(v);
          } catch {
            bad++;
          }
        })
      );
      if (cancelled) return;
      setStore(next);
      setCorrupt(bad);
      setReady(true);
    })().catch(() => !cancelled && setReady(true));
    return () => {
      cancelled = true;
    };
  }, [dek, status]);

  const persist = useCallback(async (c: CollectionName, value: { id: string; updatedAt: number }) => {
    if (!dek) throw new Error("Vault is locked.");
    const sealed = await sealJson(dek, value, `${c}:${value.id}`);
    await db.putItem({ id: value.id, collection: c, updatedAt: value.updatedAt, ...sealed });
  }, [dek]);

  const save = useCallback(async <K extends CollectionName>(c: K, value: Input<K>): Promise<CollectionMap[K]> => {
    const now = Date.now();
    const existing = value.id ? (storeRef.current[c] as CollectionMap[K][]).find((x) => x.id === value.id) : undefined;
    const rec = { ...(existing ?? {}), ...value, id: value.id ?? uid(), createdAt: existing?.createdAt ?? now, updatedAt: now } as CollectionMap[K];
    await persist(c, rec);
    setStore((s) => {
      const list = s[c] as CollectionMap[K][];
      const i = list.findIndex((x) => x.id === rec.id);
      const nl = i >= 0 ? list.map((x, j) => (j === i ? rec : x)) : [...list, rec];
      return { ...s, [c]: nl };
    });
    return rec;
  }, [persist]);

  const remove = useCallback(async (c: CollectionName, id: string) => {
    await db.deleteItem(id);
    setStore((s) => ({ ...s, [c]: (s[c] as { id: string }[]).filter((x) => x.id !== id) }));
  }, []);

  const touch = useCallback((c: CollectionName, id: string) => {
    const cur = (storeRef.current[c] as { id: string; updatedAt: number; accessedAt?: number }[]).find((x) => x.id === id);
    if (!cur) return;
    const rec = { ...cur, accessedAt: Date.now() };
    setStore((s) => ({ ...s, [c]: (s[c] as typeof rec[]).map((x) => (x.id === id ? rec : x)) }));
    persist(c, rec).catch(() => undefined);
  }, [persist]);

  const value = useMemo(() => ({ ready, corrupt, store, save, remove, touch }), [ready, corrupt, store, save, remove, touch]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
