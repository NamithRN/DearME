import { useEffect, useMemo, useState, type FormEvent } from "react";
import { CalendarClock, ExternalLink, FolderKanban, Globe, Pencil, Plus, Trash2 } from "lucide-react";
import { useCollection } from "@/context/DataContext";
import { useApp } from "@/context/AppContext";
import { Button, ConfirmDialog, EmptyState, IconButton, Modal, ModalFooter, PageHeader, SearchInput, Segmented, SelectField, Tag, TextArea, TextField } from "@/components/ui";
import { GithubMark } from "@/components/Logo";
import { consumePendingAction, consumePendingQuery } from "@/lib/router";
import { fmtDate, hostOf, normalizeUrl, parseTags, safeUrl, todayStr } from "@/lib/utils";
import type { Project, ProjectStatus } from "@/types";
import { cn } from "@/utils/cn";

const STATUSES: { value: ProjectStatus; label: string; tone: string }[] = [
  { value: "idea", label: "Idea", tone: "text-sky-400" },
  { value: "active", label: "Active", tone: "text-emerald-400" },
  { value: "paused", label: "Paused", tone: "text-amber-400" },
  { value: "completed", label: "Completed", tone: "text-violet-400" },
];

interface Draft { id?: string; name: string; description: string; status: ProjectStatus; tech: string; repoUrl: string; deployUrl: string; deadline: string; notes: string }
const blank: Draft = { name: "", description: "", status: "active", tech: "", repoUrl: "", deployUrl: "", deadline: "", notes: "" };

export default function Projects() {
  const { items, save, remove, touch } = useCollection("projects");
  const { toast } = useApp();
  const [q, setQ] = useState(consumePendingQuery);
  const [filter, setFilter] = useState<"all" | ProjectStatus>("all");
  const [editing, setEditing] = useState<Draft | null>(null);
  const [del, setDel] = useState<Project | null>(null);

  useEffect(() => { if (consumePendingAction() === "new") setEditing(blank); }, []);

  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return items
      .filter((p) => (filter === "all" || p.status === filter) && (!n || [p.name, p.description, p.notes, p.tech.join(" ")].some((s) => s.toLowerCase().includes(n))))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [items, q, filter]);

  return (
    <div>
      <PageHeader title="Projects" description="Track what you're building, from idea to launch." icon={<FolderKanban className="h-5 w-5" />} actions={<Button variant="primary" onClick={() => setEditing(blank)}><Plus className="h-4 w-4" /> New project</Button>} />
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchInput value={q} onChange={setQ} placeholder="Search projects, tech, notes…" label="Search projects" className="flex-1" />
        <Segmented label="Filter by status" value={filter} onChange={setFilter} options={[{ value: "all", label: "All" }, ...STATUSES.map((s) => ({ value: s.value, label: s.label }))]} />
      </div>

      {items.length === 0 ? (
        <EmptyState icon={<FolderKanban className="h-6 w-6" />} title="No projects yet" description="Create a project to keep its description, stack, links, deadline and notes in one place." action={<Button variant="primary" onClick={() => setEditing(blank)}><Plus className="h-4 w-4" /> Create project</Button>} />
      ) : list.length === 0 ? (
        <EmptyState icon={<FolderKanban className="h-6 w-6" />} title="No matching projects" description="Try a different filter or search." />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {list.map((p) => {
            const st = STATUSES.find((s) => s.value === p.status)!;
            const overdue = p.deadline && p.status !== "completed" && p.deadline < todayStr();
            const repo = safeUrl(p.repoUrl);
            const dep = safeUrl(p.deployUrl);
            return (
              <li key={p.id} className="card card-hover flex flex-col gap-3 p-5" onClick={() => touch(p.id)}>
                <div className="flex items-start justify-between gap-3">
                  <h3 className="display min-w-0 truncate text-lg font-semibold">{p.name}</h3>
                  <span className={cn("badge shrink-0", st.tone)}><span className="h-1.5 w-1.5 rounded-full bg-current" />{st.label}</span>
                </div>
                {p.description && <p className="line-clamp-3 text-sm text-[var(--muted)]">{p.description}</p>}
                {p.tech.length > 0 && <div className="flex flex-wrap gap-1.5">{p.tech.map((t) => <Tag key={t}>{t}</Tag>)}</div>}
                {p.deadline && <p className={cn("flex items-center gap-1.5 text-xs", overdue ? "text-rose-400" : "text-[var(--muted)]")}><CalendarClock className="h-3.5 w-3.5" /> {overdue ? "Overdue · " : "Due "}{fmtDate(p.deadline)}</p>}
                {p.notes && <p className="line-clamp-2 rounded-lg bg-[var(--bg)]/40 px-3 py-2 text-xs text-[var(--muted)]">{p.notes}</p>}
                <div className="mt-auto flex items-center gap-1 border-t border-[var(--border)] pt-3">
                  {repo && <a href={repo} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-ghost"><GithubMark className="h-3.5 w-3.5" /> Repo <ExternalLink className="h-3 w-3" /></a>}
                  {dep && <a href={dep} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-ghost"><Globe className="h-3.5 w-3.5" /> {hostOf(dep)}</a>}
                  <span className="flex-1" />
                  <IconButton size="sm" label={`Edit ${p.name}`} onClick={(e) => { e.stopPropagation(); setEditing({ ...blank, ...p, tech: p.tech.join(", ") }); }}><Pencil className="h-4 w-4" /></IconButton>
                  <IconButton size="sm" label={`Delete ${p.name}`} onClick={(e) => { e.stopPropagation(); setDel(p); }}><Trash2 className="h-4 w-4 text-rose-400" /></IconButton>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ProjectForm draft={editing} onClose={() => setEditing(null)} onSave={async (d) => {
        await save({ ...d, tech: parseTags(d.tech), repoUrl: normalizeUrl(d.repoUrl), deployUrl: normalizeUrl(d.deployUrl) });
        toast(d.id ? "Project updated." : "Project created.");
        setEditing(null);
      }} />
      <ConfirmDialog open={!!del} title="Delete project?" message={<>“{del?.name}” and its notes will be permanently deleted.</>} onCancel={() => setDel(null)} onConfirm={async () => { await remove(del!.id); toast("Project deleted."); setDel(null); }} />
    </div>
  );
}

function ProjectForm({ draft, onClose, onSave }: { draft: Draft | null; onClose: () => void; onSave: (d: Draft) => Promise<void> }) {
  const [d, setD] = useState<Draft>(blank);
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (draft) { setD(draft); setErr({}); } }, [draft]);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!d.name.trim()) er.name = "Project name is required.";
    if (d.repoUrl.trim() && !safeUrl(normalizeUrl(d.repoUrl))) er.repoUrl = "Enter a valid http(s) URL.";
    if (d.deployUrl.trim() && !safeUrl(normalizeUrl(d.deployUrl))) er.deployUrl = "Enter a valid http(s) URL.";
    setErr(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try { await onSave({ ...d, name: d.name.trim() }); } finally { setBusy(false); }
  }

  return (
    <Modal open={!!draft} onClose={onClose} title={d.id ? "Edit project" : "New project"} size="lg">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Name" value={d.name} onChange={(e) => set("name", e.target.value)} error={err.name} maxLength={100} />
          <SelectField label="Status" value={d.status} onChange={(e) => set("status", e.target.value as ProjectStatus)}>
            {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </SelectField>
        </div>
        <TextArea label="Description" value={d.description} onChange={(e) => set("description", e.target.value)} maxLength={1000} rows={3} />
        <TextField label="Technology stack" hint="Comma separated, e.g. React, TypeScript, Postgres" value={d.tech} onChange={(e) => set("tech", e.target.value)} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Repository URL" value={d.repoUrl} onChange={(e) => set("repoUrl", e.target.value)} error={err.repoUrl} placeholder="https://github.com/…" inputMode="url" />
          <TextField label="Deployment URL" value={d.deployUrl} onChange={(e) => set("deployUrl", e.target.value)} error={err.deployUrl} placeholder="https://…" inputMode="url" />
        </div>
        <TextField label="Deadline" type="date" value={d.deadline} onChange={(e) => set("deadline", e.target.value)} />
        <TextArea label="Notes" value={d.notes} onChange={(e) => set("notes", e.target.value)} rows={4} maxLength={5000} />
        <ModalFooter>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" loading={busy}>{d.id ? "Save changes" : "Create project"}</Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
