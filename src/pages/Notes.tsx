import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Bookmark as BookmarkIcon, ExternalLink, Globe, NotebookPen, Pencil, Pin, Plus, Star, Trash2 } from "lucide-react";
import { useCollection } from "@/context/DataContext";
import { useApp } from "@/context/AppContext";
import { Button, ConfirmDialog, EmptyState, IconButton, Modal, ModalFooter, PageHeader, SearchInput, Segmented, Tag, TextArea, TextField } from "@/components/ui";
import { Markdown } from "@/lib/markdown";
import { consumePendingAction, consumePendingQuery } from "@/lib/router";
import { hostOf, normalizeUrl, parseTags, safeUrl, timeAgo } from "@/lib/utils";
import type { Bookmark, Note } from "@/types";
import { cn } from "@/utils/cn";

type Tab = "notes" | "bookmarks";

export default function Notes() {
  const [tab, setTab] = useState<Tab>("notes");
  const [q, setQ] = useState(consumePendingQuery);
  const [tag, setTag] = useState("");
  const [favOnly, setFavOnly] = useState(false);
  const notes = useCollection("notes");
  const marks = useCollection("bookmarks");
  const [editNote, setEditNote] = useState<NoteDraft | null>(null);
  const [editMark, setEditMark] = useState<MarkDraft | null>(null);
  const [del, setDel] = useState<{ kind: Tab; id: string; title: string } | null>(null);
  const { toast } = useApp();

  const allTags = useMemo(() => Array.from(new Set((tab === "notes" ? notes.items : marks.items).flatMap((i) => i.tags))).sort(), [tab, notes.items, marks.items]);
  useEffect(() => { if (tag && !allTags.includes(tag)) setTag(""); }, [allTags, tag]);

  const filter = <T extends Note | Bookmark>(arr: T[], fields: (i: T) => string[]) => {
    const n = q.trim().toLowerCase();
    return arr
      .filter((i) => (!tag || i.tags.includes(tag)) && (!favOnly || i.favorite) && (!n || fields(i).some((s) => s.toLowerCase().includes(n)) || i.tags.some((t) => t.toLowerCase().includes(n))))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
  };
  const noteList = useMemo(() => filter(notes.items, (i) => [i.title, i.body, i.category]), [notes.items, q, tag, favOnly]); // eslint-disable-line react-hooks/exhaustive-deps
  const markList = useMemo(() => filter(marks.items, (i) => [i.title, i.url, i.description, i.category]), [marks.items, q, tag, favOnly]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (kind: Tab, item: Note | Bookmark, key: "pinned" | "favorite") => (kind === "notes" ? notes : marks).save({ ...item, [key]: !item[key] });

  useEffect(() => { const a = consumePendingAction(); if (a === "new") setEditNote(blankNote); if (a === "bookmark") { setTab("bookmarks"); setEditMark(blankMark); } }, []);

  return (
    <div>
      <PageHeader title="Notes & Bookmarks" description="Markdown notes and a searchable library of links." icon={<NotebookPen className="h-5 w-5" />}
        actions={tab === "notes" ? <Button variant="primary" onClick={() => setEditNote(blankNote)}><Plus className="h-4 w-4" /> New note</Button> : <Button variant="primary" onClick={() => setEditMark(blankMark)}><Plus className="h-4 w-4" /> Add bookmark</Button>} />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <Segmented label="Section" value={tab} onChange={(t) => { setTab(t); setTag(""); }} options={[{ value: "notes", label: <><NotebookPen className="h-4 w-4" />Notes ({notes.items.length})</> }, { value: "bookmarks", label: <><BookmarkIcon className="h-4 w-4" />Bookmarks ({marks.items.length})</> }]} />
        <SearchInput value={q} onChange={setQ} placeholder={`Search ${tab}…`} label={`Search ${tab}`} className="flex-1" />
        <Button aria-pressed={favOnly} onClick={() => setFavOnly((f) => !f)} className={cn(favOnly && "border-[var(--accent)] text-[var(--accent-text)]")}><Star className={cn("h-4 w-4", favOnly && "fill-current")} /> Favorites</Button>
      </div>

      {allTags.length > 0 && (
        <div className="mb-5 flex flex-wrap gap-1.5" role="group" aria-label="Filter by tag">
          {allTags.map((t) => (
            <button key={t} aria-pressed={tag === t} onClick={() => setTag(tag === t ? "" : t)} className={cn("badge min-h-7 cursor-pointer", tag === t && "badge-accent")}>#{t}</button>
          ))}
        </div>
      )}

      {tab === "notes" ? (
        notes.items.length === 0 ? <EmptyState icon={<NotebookPen className="h-6 w-6" />} title="No notes yet" description="Capture ideas in Markdown. Notes are encrypted at rest." action={<Button variant="primary" onClick={() => setEditNote(blankNote)}><Plus className="h-4 w-4" /> Write a note</Button>} />
        : noteList.length === 0 ? <EmptyState icon={<NotebookPen className="h-6 w-6" />} title="No matching notes" description="Adjust your search or filters." />
        : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {noteList.map((n) => (
              <li key={n.id} className="card card-hover flex flex-col">
                <button onClick={() => { notes.touch(n.id); setEditNote({ ...n, tags: n.tags.join(", "), preview: true }); }} className="flex-1 p-4 text-left" aria-label={`Open note ${n.title}`}>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="display line-clamp-2 text-lg font-semibold">{n.title}</h3>
                    {n.pinned && <Pin className="h-4 w-4 shrink-0 fill-current text-[var(--accent-text)]" aria-label="Pinned" />}
                  </div>
                  <p className="mt-2 line-clamp-4 whitespace-pre-line text-sm text-[var(--muted)]">{n.body.replace(/[#*`>_\-\[\]]/g, "").trim() || "Empty note"}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {n.category && <span className="badge">{n.category}</span>}
                    {n.tags.slice(0, 3).map((t) => <Tag key={t}>{t}</Tag>)}
                  </div>
                </button>
                <div className="flex items-center gap-1 border-t border-[var(--border)] px-3 py-2">
                  <span className="flex-1 text-xs text-[var(--muted)]">{timeAgo(n.updatedAt)}</span>
                  <IconButton size="sm" label={n.pinned ? "Unpin note" : "Pin note"} aria-pressed={n.pinned} onClick={() => toggle("notes", n, "pinned")}><Pin className={cn("h-4 w-4", n.pinned && "fill-current text-[var(--accent-text)]")} /></IconButton>
                  <IconButton size="sm" label={n.favorite ? "Remove favorite" : "Favorite note"} aria-pressed={n.favorite} onClick={() => toggle("notes", n, "favorite")}><Star className={cn("h-4 w-4", n.favorite && "fill-amber-400 text-amber-400")} /></IconButton>
                  <IconButton size="sm" label="Delete note" onClick={() => setDel({ kind: "notes", id: n.id, title: n.title })}><Trash2 className="h-4 w-4 text-rose-400" /></IconButton>
                </div>
              </li>
            ))}
          </ul>
        )
      ) : marks.items.length === 0 ? <EmptyState icon={<BookmarkIcon className="h-6 w-6" />} title="No bookmarks yet" description="Save links you want to find again." action={<Button variant="primary" onClick={() => setEditMark(blankMark)}><Plus className="h-4 w-4" /> Add bookmark</Button>} />
      : markList.length === 0 ? <EmptyState icon={<BookmarkIcon className="h-6 w-6" />} title="No matching bookmarks" description="Adjust your search or filters." />
      : (
        <ul className="grid gap-3 md:grid-cols-2">
          {markList.map((b) => {
            const link = safeUrl(b.url);
            return (
              <li key={b.id} className="card card-hover flex flex-col gap-2 p-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]"><Globe className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <h3 className="flex items-center gap-1.5 font-semibold">{b.pinned && <Pin className="h-3.5 w-3.5 shrink-0 fill-current text-[var(--accent-text)]" aria-label="Pinned" />}<span className="truncate">{b.title}</span></h3>
                    {link ? <a href={link} target="_blank" rel="noopener noreferrer" onClick={() => marks.touch(b.id)} className="inline-flex max-w-full items-center gap-1 text-xs text-[var(--muted)] hover:text-[var(--accent-text)]"><span className="truncate">{hostOf(link)}</span><ExternalLink className="h-3 w-3 shrink-0" /></a> : <span className="text-xs text-[var(--muted)]">{b.url}</span>}
                  </div>
                  {b.category && <span className="badge shrink-0">{b.category}</span>}
                </div>
                {b.description && <p className="line-clamp-2 text-sm text-[var(--muted)]">{b.description}</p>}
                {b.tags.length > 0 && <div className="flex flex-wrap gap-1.5">{b.tags.map((t) => <Tag key={t}>{t}</Tag>)}</div>}
                <div className="mt-1 flex items-center gap-1 border-t border-[var(--border)] pt-2">
                  <IconButton size="sm" label={b.pinned ? "Unpin bookmark" : "Pin bookmark"} aria-pressed={b.pinned} onClick={() => toggle("bookmarks", b, "pinned")}><Pin className={cn("h-4 w-4", b.pinned && "fill-current text-[var(--accent-text)]")} /></IconButton>
                  <IconButton size="sm" label={b.favorite ? "Remove favorite" : "Favorite bookmark"} aria-pressed={b.favorite} onClick={() => toggle("bookmarks", b, "favorite")}><Star className={cn("h-4 w-4", b.favorite && "fill-amber-400 text-amber-400")} /></IconButton>
                  <span className="flex-1" />
                  <IconButton size="sm" label={`Edit ${b.title}`} onClick={() => setEditMark({ ...b, tags: b.tags.join(", ") })}><Pencil className="h-4 w-4" /></IconButton>
                  <IconButton size="sm" label={`Delete ${b.title}`} onClick={() => setDel({ kind: "bookmarks", id: b.id, title: b.title })}><Trash2 className="h-4 w-4 text-rose-400" /></IconButton>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <NoteEditor draft={editNote} onClose={() => setEditNote(null)} onSave={async (d) => { await notes.save({ ...d, tags: parseTags(d.tags) }); toast("Note saved."); setEditNote(null); }} />
      <MarkEditor draft={editMark} onClose={() => setEditMark(null)} onSave={async (d) => { await marks.save({ ...d, url: normalizeUrl(d.url), tags: parseTags(d.tags) }); toast("Bookmark saved."); setEditMark(null); }} />
      <ConfirmDialog open={!!del} title={`Delete ${del?.kind === "notes" ? "note" : "bookmark"}?`} message={<>“{del?.title}” will be permanently deleted.</>} onCancel={() => setDel(null)} onConfirm={async () => { await (del!.kind === "notes" ? notes : marks).remove(del!.id); toast("Deleted."); setDel(null); }} />
    </div>
  );
}

interface NoteDraft { id?: string; title: string; body: string; category: string; tags: string; pinned: boolean; favorite: boolean; preview?: boolean }
const blankNote: NoteDraft = { title: "", body: "", category: "", tags: "", pinned: false, favorite: false };

function NoteEditor({ draft, onClose, onSave }: { draft: NoteDraft | null; onClose: () => void; onSave: (d: NoteDraft) => Promise<void> }) {
  const [d, setD] = useState<NoteDraft>(blankNote);
  const [preview, setPreview] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (draft) { setD(draft); setPreview(!!draft.preview); setErr(""); } }, [draft]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!d.title.trim()) return setErr("Add a title.");
    setBusy(true);
    try { const { preview: _p, ...rest } = d; void _p; await onSave({ ...rest, title: d.title.trim() }); } finally { setBusy(false); }
  }

  return (
    <Modal open={!!draft} onClose={onClose} title={d.id ? "Note" : "New note"} size="lg">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <TextField label="Title" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} error={err} maxLength={150} />
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[0.8125rem] font-medium" id="body-label">Content <span className="font-normal text-[var(--muted)]">(Markdown)</span></span>
            <Segmented label="Editor mode" value={preview ? "preview" : "write"} onChange={(v) => setPreview(v === "preview")} options={[{ value: "write", label: "Write" }, { value: "preview", label: "Preview" }]} />
          </div>
          {preview ? (
            <div className="min-h-[14rem] rounded-xl border border-[var(--border)] p-4">{d.body.trim() ? <Markdown source={d.body} /> : <p className="text-sm text-[var(--muted)]">Nothing to preview.</p>}</div>
          ) : (
            <textarea aria-labelledby="body-label" className="input min-h-[14rem] font-mono text-sm" value={d.body} onChange={(e) => setD({ ...d, body: e.target.value })} placeholder={"# Heading\n- list item\n- [ ] task\n**bold**, *italic*, `code`, [link](https://…)"} maxLength={100000} />
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Category" value={d.category} onChange={(e) => setD({ ...d, category: e.target.value })} maxLength={40} placeholder="Ideas, Work…" />
          <TextField label="Tags" hint="Comma separated" value={d.tags} onChange={(e) => setD({ ...d, tags: e.target.value })} />
        </div>
        <div className="flex flex-wrap gap-5 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-violet-500" checked={d.pinned} onChange={(e) => setD({ ...d, pinned: e.target.checked })} /> Pinned</label>
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-violet-500" checked={d.favorite} onChange={(e) => setD({ ...d, favorite: e.target.checked })} /> Favorite</label>
        </div>
        <ModalFooter><Button onClick={onClose}>Close</Button><Button type="submit" variant="primary" loading={busy}>Save note</Button></ModalFooter>
      </form>
    </Modal>
  );
}

interface MarkDraft { id?: string; title: string; url: string; description: string; category: string; tags: string; pinned: boolean; favorite: boolean }
const blankMark: MarkDraft = { title: "", url: "", description: "", category: "", tags: "", pinned: false, favorite: false };

function MarkEditor({ draft, onClose, onSave }: { draft: MarkDraft | null; onClose: () => void; onSave: (d: MarkDraft) => Promise<void> }) {
  const [d, setD] = useState<MarkDraft>(blankMark);
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (draft) { setD(draft); setErr({}); } }, [draft]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!d.url.trim() || !safeUrl(normalizeUrl(d.url))) er.url = "Enter a valid http(s) URL.";
    setErr(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try { await onSave({ ...d, title: d.title.trim() || hostOf(normalizeUrl(d.url)) }); } finally { setBusy(false); }
  }

  return (
    <Modal open={!!draft} onClose={onClose} title={d.id ? "Edit bookmark" : "New bookmark"}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <TextField label="URL" value={d.url} onChange={(e) => setD({ ...d, url: e.target.value })} error={err.url} placeholder="https://…" inputMode="url" />
        <TextField label="Title" hint="Leave empty to use the site name" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} maxLength={150} />
        <TextArea label="Description" value={d.description} onChange={(e) => setD({ ...d, description: e.target.value })} rows={2} maxLength={500} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Category" value={d.category} onChange={(e) => setD({ ...d, category: e.target.value })} maxLength={40} />
          <TextField label="Tags" hint="Comma separated" value={d.tags} onChange={(e) => setD({ ...d, tags: e.target.value })} />
        </div>
        <div className="flex flex-wrap gap-5 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-violet-500" checked={d.pinned} onChange={(e) => setD({ ...d, pinned: e.target.checked })} /> Pinned</label>
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-violet-500" checked={d.favorite} onChange={(e) => setD({ ...d, favorite: e.target.checked })} /> Favorite</label>
        </div>
        <ModalFooter><Button onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" loading={busy}>Save bookmark</Button></ModalFooter>
      </form>
    </Modal>
  );
}
