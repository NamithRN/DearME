import { useEffect, useMemo, useState, type ComponentType, type ReactNode } from "react";
import {
  Bookmark as BookmarkIcon, CheckSquare, CornerDownLeft, Download, FolderKanban, Info, KeyRound, LayoutDashboard, Lock, MoreHorizontal,
  NotebookPen, PanelLeftClose, PanelLeftOpen, RefreshCw, Search, Settings as SettingsIcon, UserRound, WifiOff,
} from "lucide-react";
import { GithubMark, Logo } from "./Logo";
import { Button, IconButton, Modal } from "./ui";
import { cn } from "@/utils/cn";
import { navigate, useRoute, type RouteId } from "@/lib/router";
import { useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { APP_VERSION, DEVELOPER } from "@/lib/meta";

export const NAV: { id: RouteId; label: string; icon: ComponentType<{ className?: string }>; primary?: boolean }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, primary: true },
  { id: "identity", label: "My Identity", icon: UserRound },
  { id: "vault", label: "Secure Vault", icon: KeyRound, primary: true },
  { id: "projects", label: "Projects", icon: FolderKanban },
  { id: "github", label: "GitHub", icon: GithubMark },
  { id: "notes", label: "Notes & Bookmarks", icon: NotebookPen, primary: true },
  { id: "productivity", label: "Productivity", icon: CheckSquare, primary: true },
  { id: "settings", label: "Settings", icon: SettingsIcon },
  { id: "about", label: "About", icon: Info },
];

const SHORTCUTS = [
  ["Ctrl / ⌘ + K", "Global search"],
  ["Alt + 1 … 9", "Jump to a module"],
  ["Alt + L", "Lock the vault"],
  ["?", "Show this help"],
  ["Esc", "Close dialogs"],
];

export function Credits({ className }: { className?: string }) {
  return (
    <p className={cn("text-xs text-[var(--muted)]", className)}>
      DearME v{APP_VERSION} · Created by{" "}
      <a className="font-medium text-[var(--text)] underline-offset-4 hover:underline" href={DEVELOPER.portfolio} target="_blank" rel="noopener noreferrer">{DEVELOPER.name}</a>
      {" · "}
      <a className="underline-offset-4 hover:underline" href={DEVELOPER.github} target="_blank" rel="noopener noreferrer">GitHub</a>
    </p>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const route = useRoute();
  const { settings, update, canInstall, install, updateReady, applyUpdate, online } = useApp();
  const { lock } = useAuth();
  const [searchOpen, setSearchOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const collapsed = settings.sidebarCollapsed;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setSearchOpen(true); return; }
      if (e.altKey && /^[1-9]$/.test(e.key)) { e.preventDefault(); navigate(NAV[Number(e.key) - 1].id); return; }
      if (e.altKey && e.key.toLowerCase() === "l") { e.preventDefault(); lock(); return; }
      if (e.key === "?" && !typing) { e.preventDefault(); setHelpOpen(true); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lock]);

  useEffect(() => { setMoreOpen(false); }, [route]);

  return (
    <div className="min-h-dvh">
      <a href="#main" className="skip-link" onClick={(e) => { e.preventDefault(); document.getElementById("main")?.focus(); }}>Skip to content</a>

      {/* Desktop sidebar */}
      <aside className={cn("fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-[var(--border)] bg-[color-mix(in_srgb,var(--bg)_88%,transparent)] backdrop-blur-xl transition-[width] duration-200 md:flex", collapsed ? "w-[4.5rem]" : "w-64")}>
        <div className={cn("flex h-16 items-center gap-3 px-4", collapsed && "justify-center px-0")}>
          <Logo size={34} />
          {!collapsed && <span className="display text-xl font-semibold">DearME</span>}
        </div>
        <nav aria-label="Main" className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
          {NAV.map((n, i) => {
            const active = route === n.id;
            return (
              <a key={n.id} href={`#/${n.id}`} aria-current={active ? "page" : undefined} title={collapsed ? `${n.label} (Alt+${i + 1})` : undefined}
                className={cn("group flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition", collapsed && "justify-center px-0", active ? "bg-[var(--accent-soft)] text-[var(--accent-text)]" : "text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]")}>
                <n.icon className="h-[1.15rem] w-[1.15rem] shrink-0" aria-hidden />
                {!collapsed && <span className="flex-1 truncate">{n.label}</span>}
                {!collapsed && <kbd className="hidden text-[0.65rem] opacity-0 transition group-hover:opacity-60 lg:block">Alt {i + 1}</kbd>}
                {collapsed && <span className="sr-only">{n.label}</span>}
              </a>
            );
          })}
        </nav>
        <div className="space-y-2 border-t border-[var(--border)] p-3">
          <Button variant="ghost" className={cn("w-full justify-start text-[var(--muted)]", collapsed && "justify-center px-0")} onClick={() => lock()} aria-label="Lock vault" title="Lock vault (Alt+L)">
            <Lock className="h-4 w-4" /> {!collapsed && "Lock vault"}
          </Button>
          <Button variant="ghost" className={cn("w-full justify-start text-[var(--muted)]", collapsed && "justify-center px-0")} onClick={() => update({ sidebarCollapsed: !collapsed })} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />} {!collapsed && "Collapse"}
          </Button>
        </div>
      </aside>

      <div className={cn("transition-[padding] duration-200", collapsed ? "md:pl-[4.5rem]" : "md:pl-64")}>
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-[var(--border)] bg-[color-mix(in_srgb,var(--bg)_82%,transparent)] px-4 backdrop-blur-xl sm:px-6 md:h-16">
          <div className="flex items-center gap-2.5 md:hidden">
            <Logo size={30} />
            <span className="display text-lg font-semibold">DearME</span>
          </div>
          <button onClick={() => setSearchOpen(true)} className="ml-auto hidden h-10 w-full max-w-md items-center gap-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm text-[var(--muted)] transition hover:border-[var(--accent)] md:ml-0 md:flex" aria-label="Open global search">
            <Search className="h-4 w-4" /> <span className="flex-1 text-left">Search everything…</span>
            <kbd className="rounded-md border border-[var(--border-strong)] px-1.5 py-0.5 text-[0.65rem]">Ctrl K</kbd>
          </button>
          <div className="ml-auto flex items-center gap-1.5">
            {!online && <span className="badge" title="You are offline. Local data still works."><WifiOff className="h-3 w-3" /> Offline</span>}
            {canInstall && <Button size="sm" onClick={install} className="hidden sm:inline-flex"><Download className="h-4 w-4" /> Install</Button>}
            <IconButton label="Search" className="md:hidden" onClick={() => setSearchOpen(true)}><Search className="h-5 w-5" /></IconButton>
            <IconButton label="Lock vault" onClick={() => lock()} className="md:hidden"><Lock className="h-5 w-5" /></IconButton>
            <IconButton label="Keyboard shortcuts" onClick={() => setHelpOpen(true)} className="hidden md:inline-flex"><span className="text-base font-semibold">?</span></IconButton>
          </div>
        </header>

        {updateReady && (
          <div className="flex flex-wrap items-center justify-center gap-3 bg-[var(--accent-strong)] px-4 py-2 text-sm text-white" role="status">
            <RefreshCw className="h-4 w-4" /> A new version of DearME is ready.
            <button onClick={applyUpdate} className="rounded-md bg-white/20 px-2.5 py-1 font-medium hover:bg-white/30">Update now</button>
          </div>
        )}

        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 outline-none sm:px-6 md:pb-12 md:pt-8">
          <div key={route} className="page-in">{children}</div>
          <footer className="mt-14 flex flex-col items-center justify-between gap-2 border-t border-[var(--border)] pt-5 sm:flex-row">
            <Credits />
            <p className="text-xs text-[var(--muted)]">Everything about you. One private space.</p>
          </footer>
        </main>
      </div>

      {/* Mobile bottom nav */}
      <nav aria-label="Primary" className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[color-mix(in_srgb,var(--bg)_90%,transparent)] backdrop-blur-xl md:hidden">
        <ul className="grid grid-cols-5">
          {NAV.filter((n) => n.primary).map((n) => {
            const active = route === n.id;
            return (
              <li key={n.id}>
                <a href={`#/${n.id}`} aria-current={active ? "page" : undefined} className={cn("flex min-h-14 flex-col items-center justify-center gap-0.5 text-[0.65rem] font-medium", active ? "text-[var(--accent-text)]" : "text-[var(--muted)]")}>
                  <n.icon className="h-5 w-5" aria-hidden /> {n.label.split(" ")[0] === "Secure" ? "Vault" : n.label.split(" ")[0]}
                </a>
              </li>
            );
          })}
          <li>
            <button onClick={() => setMoreOpen(true)} className="flex min-h-14 w-full flex-col items-center justify-center gap-0.5 text-[0.65rem] font-medium text-[var(--muted)]" aria-haspopup="dialog">
              <MoreHorizontal className="h-5 w-5" aria-hidden /> More
            </button>
          </li>
        </ul>
      </nav>

      <Modal open={moreOpen} onClose={() => setMoreOpen(false)} title="All modules" size="sm">
        <ul className="grid grid-cols-2 gap-2">
          {NAV.map((n) => (
            <li key={n.id}>
              <a href={`#/${n.id}`} onClick={() => setMoreOpen(false)} className={cn("flex min-h-14 items-center gap-2.5 rounded-xl border border-[var(--border)] px-3 text-sm font-medium", route === n.id ? "bg-[var(--accent-soft)] text-[var(--accent-text)]" : "bg-[var(--surface)]")}>
                <n.icon className="h-4 w-4 shrink-0" /> {n.label}
              </a>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex gap-2">
          {canInstall && <Button className="flex-1" onClick={install}><Download className="h-4 w-4" /> Install app</Button>}
          <Button className="flex-1" onClick={() => { setMoreOpen(false); lock(); }}><Lock className="h-4 w-4" /> Lock</Button>
        </div>
      </Modal>

      <Modal open={helpOpen} onClose={() => setHelpOpen(false)} title="Keyboard shortcuts" size="sm">
        <dl className="divide-y divide-[var(--border)]">
          {SHORTCUTS.map(([k, d]) => (
            <div key={k} className="flex items-center justify-between py-2.5 text-sm">
              <dt className="text-[var(--muted)]">{d}</dt>
              <dd><kbd className="rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1 text-xs">{k}</kbd></dd>
            </div>
          ))}
        </dl>
      </Modal>

      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}

/* ---------------- Global search ---------------- */
interface Result { key: string; title: string; sub: string; route: RouteId; icon: ComponentType<{ className?: string }>; group: string }

function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { store } = useData();
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);

  useEffect(() => { if (open) { setQ(""); setIdx(0); } }, [open]);

  const results = useMemo<Result[]>(() => {
    const needle = q.trim().toLowerCase();
    const pages: Result[] = NAV.map((n) => ({ key: `p-${n.id}`, title: n.label, sub: "Go to page", route: n.id, icon: n.icon, group: "Pages" }));
    if (!needle) return pages.slice(0, 9);
    const m = (...s: (string | undefined)[]) => s.some((x) => x?.toLowerCase().includes(needle));
    const out: Result[] = pages.filter((p) => m(p.title));
    // Vault search intentionally excludes password fields.
    store.vault.forEach((v) => m(v.title, v.username, v.url, v.category) && out.push({ key: v.id, title: v.title, sub: v.username || v.url, route: "vault", icon: KeyRound, group: "Vault" }));
    store.projects.forEach((p) => m(p.name, p.description, p.tech.join(" ")) && out.push({ key: p.id, title: p.name, sub: p.status, route: "projects", icon: FolderKanban, group: "Projects" }));
    store.notes.forEach((n) => m(n.title, n.body, n.tags.join(" "), n.category) && out.push({ key: n.id, title: n.title, sub: n.category || "Note", route: "notes", icon: NotebookPen, group: "Notes" }));
    store.bookmarks.forEach((b) => m(b.title, b.url, b.description, b.tags.join(" ")) && out.push({ key: b.id, title: b.title, sub: b.url, route: "notes", icon: BookmarkIcon, group: "Bookmarks" }));
    store.tasks.forEach((t) => m(t.title, t.notes) && out.push({ key: t.id, title: t.title, sub: t.done ? "Completed task" : "Task", route: "productivity", icon: CheckSquare, group: "Tasks" }));
    store.events.forEach((t) => m(t.title, t.location) && out.push({ key: t.id, title: t.title, sub: "Event", route: "productivity", icon: CheckSquare, group: "Events" }));
    return out.slice(0, 30);
  }, [q, store]);

  useEffect(() => setIdx(0), [q]);

  const go = (r: Result) => {
    onClose();
    navigate(r.route, r.group === "Pages" ? "" : r.title);
  };

  return (
    <Modal open={open} onClose={onClose} title="Search" size="md">
      <div className="space-y-3" onKeyDown={(e) => {
        if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(i + 1, results.length - 1)); }
        else if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
        else if (e.key === "Enter" && results[idx]) { e.preventDefault(); go(results[idx]); }
      }}>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
          <input data-autofocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search vault, projects, notes, tasks…" aria-label="Search everything" className="input pl-9" role="combobox" aria-expanded aria-controls="search-results" autoComplete="off" />
        </div>
        <ul id="search-results" role="listbox" aria-label="Results" className="max-h-[50dvh] space-y-1 overflow-y-auto">
          {results.length === 0 && <li className="py-8 text-center text-sm text-[var(--muted)]">No results for “{q}”.</li>}
          {results.map((r, i) => (
            <li key={r.key} role="option" aria-selected={i === idx}>
              <button onClick={() => go(r)} onMouseEnter={() => setIdx(i)} className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left", i === idx ? "bg-[var(--accent-soft)]" : "hover:bg-[var(--surface-hover)]")}>
                <r.icon className="h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{r.title}</span>
                  <span className="block truncate text-xs text-[var(--muted)]">{r.sub}</span>
                </span>
                <span className="badge">{r.group}</span>
                {i === idx && <CornerDownLeft className="h-3.5 w-3.5 text-[var(--muted)]" />}
              </button>
            </li>
          ))}
        </ul>
        <p className="text-xs text-[var(--muted)]">Passwords are never searched or shown here.</p>
      </div>
    </Modal>
  );
}
