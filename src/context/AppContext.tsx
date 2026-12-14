import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CheckCircle2, Info, TriangleAlert, X } from "lucide-react";

/* ---------------- Settings (non-sensitive, plain localStorage) ---------------- */
export type ThemeMode = "light" | "dark" | "system";
export const WIDGETS = [
  { id: "stats", label: "Overview numbers" },
  { id: "security", label: "Security status" },
  { id: "recent", label: "Recently accessed" },
  { id: "productivity", label: "Productivity chart" },
  { id: "today", label: "Today's focus" },
  { id: "projects", label: "Active projects" },
] as const;
export type WidgetId = (typeof WIDGETS)[number]["id"];

export interface Settings {
  theme: ThemeMode;
  autoLockMinutes: number;
  clipboardClearSeconds: number;
  sidebarCollapsed: boolean;
  widgets: Record<WidgetId, boolean>;
}

const DEFAULTS: Settings = {
  theme: "dark",
  autoLockMinutes: 5,
  clipboardClearSeconds: 20,
  sidebarCollapsed: false,
  widgets: { stats: true, security: true, recent: true, productivity: true, today: true, projects: true },
};
const KEY = "dearme.settings.v1";

function loadSettings(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "{}") as Partial<Settings>;
    return { ...DEFAULTS, ...raw, widgets: { ...DEFAULTS.widgets, ...(raw.widgets ?? {}) } };
  } catch {
    return DEFAULTS;
  }
}

/* ---------------- Toasts ---------------- */
type ToastKind = "success" | "error" | "info";
interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
  action?: { label: string; run: () => void };
}

/* ---------------- PWA ---------------- */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface AppCtx {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  resetSettings: () => void;
  toast: (message: string, kind?: ToastKind, action?: ToastItem["action"]) => void;
  canInstall: boolean;
  installed: boolean;
  install: () => Promise<void>;
  updateReady: boolean;
  applyUpdate: () => void;
  online: boolean;
}

const Ctx = createContext<AppCtx | null>(null);
export const useApp = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useApp outside provider");
  return c;
};

export function AppProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [installEvt, setInstallEvt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(() => window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true);
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [online, setOnline] = useState(navigator.onLine);
  const nextId = useRef(1);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((s) => {
      const next = { ...s, ...patch };
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const resetSettings = useCallback(() => {
    localStorage.removeItem(KEY);
    setSettings(DEFAULTS);
  }, []);

  // Theme application
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = settings.theme === "dark" || (settings.theme === "system" && mq.matches);
      document.documentElement.dataset.theme = dark ? "dark" : "light";
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0d0d10" : "#f6f5f9");
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [settings.theme]);

  const toast = useCallback((message: string, kind: ToastKind = "success", action?: ToastItem["action"]) => {
    const id = nextId.current++;
    setToasts((t) => [...t.slice(-3), { id, kind, message, action }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), action ? 10000 : 4200);
  }, []);

  // Install prompt + online status
  useEffect(() => {
    const onBip = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallEvt(null);
    };
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("beforeinstallprompt", onBip);
    window.addEventListener("appinstalled", onInstalled);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBip);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  // Service worker registration + update handling
  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator) || !window.isSecureContext) return;
    let reloading = false;
    const onChange = () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onChange);
    navigator.serviceWorker
      .register("./sw.js", { scope: "./" })
      .then((reg) => {
        if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting);
        reg.addEventListener("updatefound", () => {
          const nw = reg.installing;
          nw?.addEventListener("statechange", () => {
            if (nw.state === "installed" && navigator.serviceWorker.controller) setWaiting(nw);
          });
        });
        const check = () => reg.update().catch(() => undefined);
        const t = window.setInterval(check, 60 * 60 * 1000);
        document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && check());
        return () => window.clearInterval(t);
      })
      .catch(() => undefined);
    return () => navigator.serviceWorker.removeEventListener("controllerchange", onChange);
  }, []);

  const install = useCallback(async () => {
    if (!installEvt) return;
    await installEvt.prompt();
    const { outcome } = await installEvt.userChoice;
    if (outcome === "accepted") setInstalled(true);
    setInstallEvt(null);
  }, [installEvt]);

  const applyUpdate = useCallback(() => waiting?.postMessage({ type: "SKIP_WAITING" }), [waiting]);

  const value = useMemo<AppCtx>(
    () => ({ settings, update, resetSettings, toast, canInstall: !!installEvt && !installed, installed, install, updateReady: !!waiting, applyUpdate, online }),
    [settings, update, resetSettings, toast, installEvt, installed, install, waiting, applyUpdate, online]
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[100] flex flex-col items-center gap-2 px-4 md:bottom-6 md:items-end md:px-6" aria-live="polite" role="status">
        {toasts.map((t) => (
          <div key={t.id} className="toast pointer-events-auto flex max-w-md items-start gap-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-solid)] px-4 py-3 text-sm shadow-2xl">
            {t.kind === "success" ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /> : t.kind === "error" ? <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" /> : <Info className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />}
            <span className="min-w-0 flex-1 break-words">{t.message}</span>
            {t.action && (
              <button className="shrink-0 font-medium text-violet-400 hover:underline" onClick={() => { t.action!.run(); setToasts((x) => x.filter((y) => y.id !== t.id)); }}>
                {t.action.label}
              </button>
            )}
            <button aria-label="Dismiss notification" className="shrink-0 text-[var(--muted)] hover:text-[var(--text)]" onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))}>
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
