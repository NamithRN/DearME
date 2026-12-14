import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Copy, ExternalLink, Eye, EyeOff, KeyRound, Pencil, Plus, Shield, Sparkles, Star, Trash2, User } from "lucide-react";
import { useCollection } from "@/context/DataContext";
import { useApp } from "@/context/AppContext";
import { Button, ConfirmDialog, EmptyState, IconButton, Modal, ModalFooter, PageHeader, SearchInput, SecretField, SelectField, StrengthMeter, TextArea, TextField } from "@/components/ui";
import { PasswordGenerator } from "@/components/PasswordGenerator";
import { consumePendingAction, consumePendingQuery } from "@/lib/router";
import { copyToClipboard, hostOf, normalizeUrl, passwordStrength, safeUrl, timeAgo } from "@/lib/utils";
import { VAULT_CATEGORIES, type VaultItem } from "@/types";
import { cn } from "@/utils/cn";

interface Draft { id?: string; title: string; username: string; password: string; url: string; category: string; notes: string; favorite: boolean }
const blank: Draft = { title: "", username: "", password: "", url: "", category: "Personal", notes: "", favorite: false };

export default function Vault() {
  const { items, save, remove, touch } = useCollection("vault");
  const { settings, toast } = useApp();
  const [q, setQ] = useState(consumePendingQuery);
  const [cat, setCat] = useState("All");
  const [favOnly, setFavOnly] = useState(false);
  const [editing, setEditing] = useState<Draft | null>(null);
  const [genOpen, setGenOpen] = useState(false);
  const [toDelete, setToDelete] = useState<VaultItem | null>(null);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const timers = useRef<Record<string, number>>({});

  useEffect(() => { if (consumePendingAction() === "new") setEditing(blank); return () => Object.values(timers.current).forEach(clearTimeout); }, []);

  const reuse = useMemo(() => {
    const m = new Map<string, number>();
    items.forEach((i) => i.password && m.set(i.password, (m.get(i.password) ?? 0) + 1));
    return m;
  }, [items]);

  const categories = useMemo(() => ["All", ...Array.from(new Set([...VAULT_CATEGORIES, ...items.map((i) => i.category).filter(Boolean)]))], [items]);

  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return items
      .filter((i) => (cat === "All" || i.category === cat) && (!favOnly || i.favorite) && (!n || [i.title, i.username, i.url, i.category, i.notes].some((s) => s?.toLowerCase().includes(n))))
      .sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.title.localeCompare(b.title));
  }, [items, q, cat, favOnly]);

  const copy = async (item: VaultItem, field: "password" | "username") => {
    const ok = await copyToClipboard(item[field], field === "password" ? settings.clipboardClearSeconds : 0);
    if (ok) {
      touch(item.id);
      toast(field === "password" ? (settings.clipboardClearSeconds ? `Password copied. Clipboard clears in ${settings.clipboardClearSeconds}s.` : "Password copied.") : "Username copied.");
    } else toast("Clipboard access was denied by the browser.", "error");
  };

  const toggleReveal = (item: VaultItem) => {
    const on = !revealed[item.id];
    setRevealed((r) => ({ ...r, [item.id]: on }));
    window.clearTimeout(timers.current[item.id]);
    if (on) {
      touch(item.id);
      timers.current[item.id] = window.setTimeout(() => setRevealed((r) => ({ ...r, [item.id]: false })), 15000);
    }
  };

  return (
    <div>
      <PageHeader
        title="Secure Vault"
        description="Credentials encrypted with AES-256-GCM on this device."
        icon={<KeyRound className="h-5 w-5" />}
        actions={
          <>
            <Button onClick={() => setGenOpen(true)}><Sparkles className="h-4 w-4" /> Generator</Button>
            <Button variant="primary" onClick={() => setEditing(blank)}><Plus className="h-4 w-4" /> Add credential</Button>
          </>
        }
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row">
        <SearchInput value={q} onChange={setQ} placeholder="Search title, username, URL…" label="Search vault" className="flex-1" />
        <select aria-label="Filter by category" value={cat} onChange={(e) => setCat(e.target.value)} className="input sm:w-48">
          {categories.map((c) => <option key={c}>{c}</option>)}
        </select>
        <Button aria-pressed={favOnly} onClick={() => setFavOnly((f) => !f)} className={cn(favOnly && "border-[var(--accent)] text-[var(--accent-text)]")}>
          <Star className={cn("h-4 w-4", favOnly && "fill-current")} /> Favorites
        </Button>
      </div>

      {items.length === 0 ? (
        <EmptyState icon={<Shield className="h-6 w-6" />} title="Your vault is empty" description="Add your first credential. It is encrypted before it ever touches storage." action={<Button variant="primary" onClick={() => setEditing(blank)}><Plus className="h-4 w-4" /> Add credential</Button>} />
      ) : list.length === 0 ? (
        <EmptyState icon={<KeyRound className="h-6 w-6" />} title="No matches" description="Try a different search or category." />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {list.map((i) => {
            const s = passwordStrength(i.password);
            const link = safeUrl(i.url);
            const show = revealed[i.id];
            return (
              <li key={i.id} className="card card-hover flex flex-col gap-3 p-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-sm font-semibold uppercase text-[var(--accent-text)]" aria-hidden>{i.title.slice(0, 1)}</span>
                  <div className="min-w-0 flex-1">
                    <h3 className="flex items-center gap-1.5 truncate font-semibold">{i.favorite && <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400" aria-label="Favorite" />}<span className="truncate">{i.title}</span></h3>
                    {link ? (
                      <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1 truncate text-xs text-[var(--muted)] hover:text-[var(--accent-text)]">
                        <span className="truncate">{hostOf(link)}</span><ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    ) : i.url ? <span className="text-xs text-[var(--muted)]">{i.url}</span> : null}
                  </div>
                  <span className="badge shrink-0">{i.category}</span>
                </div>

                <dl className="space-y-1.5 text-sm">
                  {i.username && (
                    <div className="flex items-center gap-2"><dt className="sr-only">Username</dt><User className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" aria-hidden /><dd className="min-w-0 flex-1 truncate">{i.username}</dd></div>
                  )}
                  <div className="flex items-center gap-2">
                    <dt className="sr-only">Password</dt><KeyRound className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" aria-hidden />
                    <dd className="min-w-0 flex-1 truncate font-mono text-[0.85rem]">{show ? i.password : "••••••••••••"}</dd>
                  </div>
                </dl>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={cn("badge", s.score >= 3 ? "text-emerald-400" : s.score === 2 ? "text-amber-400" : "text-rose-400")}>{s.label}</span>
                  {(reuse.get(i.password) ?? 0) > 1 && <span className="badge text-amber-400">Reused</span>}
                  <span className="ml-auto text-xs text-[var(--muted)]">Updated {timeAgo(i.updatedAt)}</span>
                </div>

                <div className="flex items-center gap-1 border-t border-[var(--border)] pt-3">
                  <IconButton size="sm" label={show ? `Hide password for ${i.title}` : `Show password for ${i.title}`} onClick={() => toggleReveal(i)}>{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</IconButton>
                  <Button size="sm" variant="ghost" onClick={() => copy(i, "password")} aria-label={`Copy password for ${i.title}`}><Copy className="h-3.5 w-3.5" /> Password</Button>
                  {i.username && <Button size="sm" variant="ghost" onClick={() => copy(i, "username")} aria-label={`Copy username for ${i.title}`}><Copy className="h-3.5 w-3.5" /> User</Button>}
                  <span className="flex-1" />
                  <IconButton size="sm" label={`Edit ${i.title}`} onClick={() => setEditing({ ...blank, ...i })}><Pencil className="h-4 w-4" /></IconButton>
                  <IconButton size="sm" label={`Delete ${i.title}`} onClick={() => setToDelete(i)}><Trash2 className="h-4 w-4 text-rose-400" /></IconButton>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <CredentialForm draft={editing} categories={categories.filter((c) => c !== "All")} onClose={() => setEditing(null)} onSave={async (d) => {
        const url = normalizeUrl(d.url);
        const prev = items.find((x) => x.id === d.id);
        await save({ ...d, url, passwordChangedAt: prev && prev.password !== d.password ? Date.now() : prev?.passwordChangedAt });
        toast(d.id ? "Credential updated." : "Credential saved and encrypted.");
        setEditing(null);
      }} />

      <Modal open={genOpen} onClose={() => setGenOpen(false)} title="Password generator" description="Generated locally with a cryptographically secure random source.">
        <PasswordGenerator />
      </Modal>

      <ConfirmDialog open={!!toDelete} title="Delete credential?" message={<>“{toDelete?.title}” will be permanently removed from this device. This cannot be undone.</>} onCancel={() => setToDelete(null)} onConfirm={async () => { await remove(toDelete!.id); toast("Credential deleted."); setToDelete(null); }} />
    </div>
  );
}

function CredentialForm({ draft, categories, onClose, onSave }: { draft: Draft | null; categories: string[]; onClose: () => void; onSave: (d: Draft) => Promise<void> }) {
  const [d, setD] = useState<Draft>(blank);
  const [err, setErr] = useState<Record<string, string>>({});
  const [gen, setGen] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (draft) { setD(draft); setErr({}); setGen(false); } }, [draft]);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!d.title.trim()) er.title = "Give this credential a name.";
    if (d.title.length > 120) er.title = "Keep the name under 120 characters.";
    if (!d.password) er.password = "A password is required.";
    if (d.url.trim() && !safeUrl(normalizeUrl(d.url))) er.url = "Enter a valid http(s) URL.";
    setErr(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try { await onSave({ ...d, title: d.title.trim(), username: d.username.trim() }); } catch { setErr({ title: "Could not save. Please try again." }); } finally { setBusy(false); }
  }

  return (
    <Modal open={!!draft} onClose={onClose} title={d.id ? "Edit credential" : "New credential"} size="md">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <TextField label="Name" value={d.title} onChange={(e) => set("title", e.target.value)} error={err.title} placeholder="e.g. GitHub" maxLength={120} required />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Username / email" value={d.username} onChange={(e) => set("username", e.target.value)} autoComplete="off" />
          <SelectField label="Category" value={d.category} onChange={(e) => set("category", e.target.value)}>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </SelectField>
        </div>
        <div className="space-y-2">
          <SecretField label="Password" value={d.password} onChange={(v) => set("password", v)} error={err.password} autoComplete="new-password" />
          <StrengthMeter password={d.password} />
          <Button size="sm" onClick={() => setGen((g) => !g)} aria-expanded={gen}><Sparkles className="h-3.5 w-3.5" /> {gen ? "Hide generator" : "Generate password"}</Button>
          {gen && <div className="rounded-xl border border-[var(--border)] p-4"><PasswordGenerator onUse={(pw) => { set("password", pw); setGen(false); }} /></div>}
        </div>
        <TextField label="Website URL" value={d.url} onChange={(e) => set("url", e.target.value)} error={err.url} placeholder="https://example.com" inputMode="url" />
        <TextArea label="Secure notes" value={d.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Recovery codes, security answers…" />
        <label className="flex items-center gap-2.5 text-sm"><input type="checkbox" checked={d.favorite} onChange={(e) => set("favorite", e.target.checked)} className="h-4 w-4 accent-violet-500" /> Mark as favorite</label>
        <ModalFooter>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" loading={busy}>{d.id ? "Save changes" : "Save credential"}</Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
