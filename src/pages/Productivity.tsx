import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Bell, CalendarDays, CheckSquare, Flag, MapPin, Pencil, Plus, Target, Trash2 } from "lucide-react";
import { useCollection } from "@/context/DataContext";
import { useApp } from "@/context/AppContext";
import { Button, ConfirmDialog, EmptyState, IconButton, Modal, ModalFooter, PageHeader, Segmented, SelectField, TextArea, TextField } from "@/components/ui";
import { consumePendingAction } from "@/lib/router";
import { dayStr, fmtDate, todayStr } from "@/lib/utils";
import type { CalendarEvent, Priority, Reminder, Task } from "@/types";
import { cn } from "@/utils/cn";

type Tab = "tasks" | "goals" | "reminders" | "events";
const PRI: Record<Priority, { label: string; tone: string }> = { high: { label: "High", tone: "text-rose-400" }, medium: { label: "Medium", tone: "text-amber-400" }, low: { label: "Low", tone: "text-sky-400" } };
const nowLocal = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

function Progress({ value, label }: { value: number; label: string }) {
  return (
    <div role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100} aria-label={label} className="h-2 overflow-hidden rounded-full bg-[var(--border-strong)]">
      <div className="h-full rounded-full bg-[var(--accent)] transition-all duration-500" style={{ width: `${value}%` }} />
    </div>
  );
}

export default function Productivity() {
  const [tab, setTab] = useState<Tab>("tasks");
  const tasks = useCollection("tasks");
  const goals = useCollection("goals");
  const reminders = useCollection("reminders");
  const events = useCollection("events");
  const { toast } = useApp();

  const today = todayStr();
  const todayGoals = goals.items.filter((g) => g.date === today);
  const open = tasks.items.filter((t) => !t.done);
  const overdue = open.filter((t) => t.due && t.due < today).length;
  const taskPct = tasks.items.length ? (tasks.items.filter((t) => t.done).length / tasks.items.length) * 100 : 0;
  const goalPct = todayGoals.length ? (todayGoals.filter((g) => g.done).length / todayGoals.length) * 100 : 0;
  const upcoming = events.items.filter((e) => e.start >= nowLocal()).length;
  const dueReminders = reminders.items.filter((r) => !r.done && r.at <= nowLocal()).length;

  return (
    <div>
      <PageHeader title="Productivity" description="Tasks, daily goals, reminders and events in one calm place." icon={<CheckSquare className="h-5 w-5" />} />

      <section aria-label="Progress overview" className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card space-y-2 p-4"><p className="eyebrow">Task completion</p><p className="display text-2xl font-semibold">{Math.round(taskPct)}%</p><Progress value={taskPct} label="Task completion" /><p className="text-xs text-[var(--muted)]">{open.length} open · {overdue} overdue</p></div>
        <div className="card space-y-2 p-4"><p className="eyebrow">Today's goals</p><p className="display text-2xl font-semibold">{todayGoals.filter((g) => g.done).length}/{todayGoals.length}</p><Progress value={goalPct} label="Today's goals" /><p className="text-xs text-[var(--muted)]">{todayGoals.length ? "Keep going" : "Set a goal for today"}</p></div>
        <div className="card space-y-2 p-4"><p className="eyebrow">Reminders due</p><p className={cn("display text-2xl font-semibold", dueReminders > 0 && "text-amber-400")}>{dueReminders}</p><p className="text-xs text-[var(--muted)]">{reminders.items.filter((r) => !r.done).length} pending in total</p></div>
        <div className="card space-y-2 p-4"><p className="eyebrow">Upcoming events</p><p className="display text-2xl font-semibold">{upcoming}</p><p className="text-xs text-[var(--muted)]">{events.items.length} saved</p></div>
      </section>

      <div className="mb-5">
        <Segmented label="Section" value={tab} onChange={setTab} options={[
          { value: "tasks", label: <><CheckSquare className="h-4 w-4" />Tasks</> },
          { value: "goals", label: <><Target className="h-4 w-4" />Goals</> },
          { value: "reminders", label: <><Bell className="h-4 w-4" />Reminders</> },
          { value: "events", label: <><CalendarDays className="h-4 w-4" />Events</> },
        ]} />
      </div>

      {tab === "tasks" && <TasksPanel tasks={tasks} toast={toast} />}
      {tab === "goals" && <GoalsPanel goals={goals} />}
      {tab === "reminders" && <RemindersPanel reminders={reminders} toast={toast} />}
      {tab === "events" && <EventsPanel events={events} toast={toast} />}
    </div>
  );
}

type Toast = (m: string, k?: "success" | "error" | "info") => void;

/* ---------------- Tasks ---------------- */
interface TaskDraft { id?: string; title: string; notes: string; priority: Priority; due: string }
function TasksPanel({ tasks, toast }: { tasks: ReturnType<typeof useCollection<"tasks">>; toast: Toast }) {
  const [filter, setFilter] = useState<"open" | "done" | "all">("open");
  const [edit, setEdit] = useState<TaskDraft | null>(null);
  const [del, setDel] = useState<Task | null>(null);
  const [clear, setClear] = useState(false);
  useEffect(() => { if (consumePendingAction() === "task") setEdit({ title: "", notes: "", priority: "medium", due: "" }); }, []);
  const today = todayStr();
  const list = useMemo(() => {
    const w = { high: 0, medium: 1, low: 2 };
    return tasks.items.filter((t) => filter === "all" || (filter === "done") === t.done).sort((a, b) => Number(a.done) - Number(b.done) || (a.due || "9999").localeCompare(b.due || "9999") || w[a.priority] - w[b.priority]);
  }, [tasks.items, filter]);
  const doneCount = tasks.items.filter((t) => t.done).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Segmented label="Task filter" value={filter} onChange={setFilter} options={[{ value: "open", label: "Open" }, { value: "done", label: "Done" }, { value: "all", label: "All" }]} />
        <span className="flex-1" />
        {doneCount > 0 && <Button size="sm" variant="ghost" onClick={() => setClear(true)}>Clear completed</Button>}
        <Button variant="primary" onClick={() => setEdit({ title: "", notes: "", priority: "medium", due: "" })}><Plus className="h-4 w-4" /> Add task</Button>
      </div>
      {tasks.items.length === 0 ? <EmptyState icon={<CheckSquare className="h-6 w-6" />} title="No tasks yet" description="Add your first task and tick it off when it's done." action={<Button variant="primary" onClick={() => setEdit({ title: "", notes: "", priority: "medium", due: "" })}><Plus className="h-4 w-4" /> Add task</Button>} />
        : list.length === 0 ? <EmptyState icon={<CheckSquare className="h-6 w-6" />} title="Nothing here" description={filter === "open" ? "All caught up. Nice work." : "No completed tasks yet."} />
        : (
          <ul className="card divide-y divide-[var(--border)]">
            {list.map((t) => (
              <li key={t.id} className="flex items-start gap-3 p-4">
                <input type="checkbox" checked={t.done} aria-label={`Mark “${t.title}” as ${t.done ? "not done" : "done"}`} onChange={() => tasks.save({ ...t, done: !t.done, completedAt: !t.done ? Date.now() : undefined })} className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-violet-500" />
                <div className="min-w-0 flex-1">
                  <p className={cn("break-words font-medium", t.done && "text-[var(--muted)] line-through")}>{t.title}</p>
                  {t.notes && <p className="mt-0.5 line-clamp-2 text-sm text-[var(--muted)]">{t.notes}</p>}
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                    <span className={cn("badge", PRI[t.priority].tone)}><Flag className="h-3 w-3" />{PRI[t.priority].label}</span>
                    {t.due && <span className={cn("badge", !t.done && t.due < today && "text-rose-400")}>{!t.done && t.due < today ? "Overdue · " : "Due "}{fmtDate(t.due)}</span>}
                  </div>
                </div>
                <IconButton size="sm" label={`Edit ${t.title}`} onClick={() => setEdit({ id: t.id, title: t.title, notes: t.notes, priority: t.priority, due: t.due })}><Pencil className="h-4 w-4" /></IconButton>
                <IconButton size="sm" label={`Delete ${t.title}`} onClick={() => setDel(t)}><Trash2 className="h-4 w-4 text-rose-400" /></IconButton>
              </li>
            ))}
          </ul>
        )}
      <TaskForm draft={edit} onClose={() => setEdit(null)} onSave={async (d) => { await tasks.save({ ...(d.id ? {} : { done: false }), ...d }); toast(d.id ? "Task updated." : "Task added."); setEdit(null); }} />
      <ConfirmDialog open={!!del} title="Delete task?" message={<>“{del?.title}” will be removed.</>} onCancel={() => setDel(null)} onConfirm={async () => { await tasks.remove(del!.id); setDel(null); }} />
      <ConfirmDialog open={clear} title="Clear completed tasks?" confirmLabel="Clear" message={<>{doneCount} completed task{doneCount === 1 ? "" : "s"} will be permanently deleted.</>} onCancel={() => setClear(false)} onConfirm={async () => { await Promise.all(tasks.items.filter((t) => t.done).map((t) => tasks.remove(t.id))); toast("Completed tasks cleared."); setClear(false); }} />
    </div>
  );
}

function TaskForm({ draft, onClose, onSave }: { draft: TaskDraft | null; onClose: () => void; onSave: (d: TaskDraft) => Promise<void> }) {
  const [d, setD] = useState<TaskDraft>({ title: "", notes: "", priority: "medium", due: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (draft) { setD(draft); setErr(""); } }, [draft]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!d.title.trim()) return setErr("Describe the task.");
    setBusy(true);
    try { await onSave({ ...d, title: d.title.trim() }); } finally { setBusy(false); }
  }
  return (
    <Modal open={!!draft} onClose={onClose} title={d.id ? "Edit task" : "New task"}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <TextField label="Task" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} error={err} maxLength={200} />
        <TextArea label="Notes" value={d.notes} onChange={(e) => setD({ ...d, notes: e.target.value })} rows={3} maxLength={2000} />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="Priority" value={d.priority} onChange={(e) => setD({ ...d, priority: e.target.value as Priority })}><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></SelectField>
          <TextField label="Due date" type="date" value={d.due} onChange={(e) => setD({ ...d, due: e.target.value })} />
        </div>
        <ModalFooter><Button onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" loading={busy}>{d.id ? "Save" : "Add task"}</Button></ModalFooter>
      </form>
    </Modal>
  );
}

/* ---------------- Goals ---------------- */
function GoalsPanel({ goals }: { goals: ReturnType<typeof useCollection<"goals">> }) {
  const [title, setTitle] = useState("");
  const [err, setErr] = useState("");
  const today = todayStr();
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - i); return dayStr(d); }), []);
  const byDay = (day: string) => goals.items.filter((g) => g.date === day);

  async function add(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return setErr("Enter a goal.");
    await goals.save({ title: title.trim(), date: today, done: false });
    setTitle(""); setErr("");
  }

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <section className="card p-5 lg:col-span-2" aria-labelledby="today-goals">
        <h2 id="today-goals" className="display mb-3 text-lg font-semibold">Today · {fmtDate(today)}</h2>
        <form onSubmit={add} className="mb-4 flex gap-2" noValidate>
          <div className="flex-1"><input aria-label="New goal for today" aria-invalid={!!err} className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What do you want to achieve today?" maxLength={150} />{err && <p role="alert" className="mt-1 text-xs text-rose-400">{err}</p>}</div>
          <Button type="submit" variant="primary"><Plus className="h-4 w-4" /> Add</Button>
        </form>
        {byDay(today).length === 0 ? <p className="py-6 text-center text-sm text-[var(--muted)]">No goals set for today. Pick one to three that matter.</p> : (
          <ul className="space-y-1">
            {byDay(today).map((g) => (
              <li key={g.id} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-[var(--surface-hover)]">
                <input type="checkbox" checked={g.done} aria-label={g.title} onChange={() => goals.save({ ...g, done: !g.done })} className="h-5 w-5 cursor-pointer accent-violet-500" />
                <span className={cn("flex-1 break-words", g.done && "text-[var(--muted)] line-through")}>{g.title}</span>
                <IconButton size="sm" label={`Delete goal ${g.title}`} onClick={() => goals.remove(g.id)}><Trash2 className="h-4 w-4 text-rose-400" /></IconButton>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="card p-5" aria-labelledby="week-goals">
        <h2 id="week-goals" className="display mb-3 text-lg font-semibold">Last 7 days</h2>
        <ul className="space-y-3">
          {days.map((day) => {
            const g = byDay(day); const done = g.filter((x) => x.done).length;
            return (
              <li key={day}>
                <div className="mb-1 flex justify-between text-xs"><span>{day === today ? "Today" : fmtDate(day)}</span><span className="text-[var(--muted)]">{g.length ? `${done}/${g.length}` : "—"}</span></div>
                <Progress value={g.length ? (done / g.length) * 100 : 0} label={`Goals on ${day}`} />
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

/* ---------------- Reminders ---------------- */
interface RemDraft { id?: string; title: string; at: string }
function RemindersPanel({ reminders, toast }: { reminders: ReturnType<typeof useCollection<"reminders">>; toast: Toast }) {
  const [edit, setEdit] = useState<RemDraft | null>(null);
  const [del, setDel] = useState<Reminder | null>(null);
  const list = [...reminders.items].sort((a, b) => Number(a.done) - Number(b.done) || a.at.localeCompare(b.at));
  const now = nowLocal();
  return (
    <div className="space-y-4">
      <div className="flex justify-end"><Button variant="primary" onClick={() => setEdit({ title: "", at: now })}><Plus className="h-4 w-4" /> Add reminder</Button></div>
      {list.length === 0 ? <EmptyState icon={<Bell className="h-6 w-6" />} title="No reminders" description="Set a reminder with a date and time. Due reminders are highlighted here and on your dashboard." action={<Button variant="primary" onClick={() => setEdit({ title: "", at: now })}><Plus className="h-4 w-4" /> Add reminder</Button>} /> : (
        <ul className="card divide-y divide-[var(--border)]">
          {list.map((r) => {
            const due = !r.done && r.at <= now;
            return (
              <li key={r.id} className="flex items-center gap-3 p-4">
                <input type="checkbox" checked={r.done} aria-label={`Mark “${r.title}” as ${r.done ? "pending" : "done"}`} onChange={() => reminders.save({ ...r, done: !r.done })} className="h-5 w-5 cursor-pointer accent-violet-500" />
                <div className="min-w-0 flex-1">
                  <p className={cn("break-words font-medium", r.done && "text-[var(--muted)] line-through")}>{r.title}</p>
                  <p className={cn("text-xs", due ? "text-amber-400" : "text-[var(--muted)]")}>{due && "Due · "}{fmtDate(r.at, true)}</p>
                </div>
                <IconButton size="sm" label={`Edit ${r.title}`} onClick={() => setEdit({ id: r.id, title: r.title, at: r.at })}><Pencil className="h-4 w-4" /></IconButton>
                <IconButton size="sm" label={`Delete ${r.title}`} onClick={() => setDel(r)}><Trash2 className="h-4 w-4 text-rose-400" /></IconButton>
              </li>
            );
          })}
        </ul>
      )}
      <SimpleForm kind="reminder" draft={edit} onClose={() => setEdit(null)} onSave={async (d) => { await reminders.save({ ...(d.id ? {} : { done: false }), id: d.id, title: d.title, at: d.at }); toast("Reminder saved."); setEdit(null); }} />
      <ConfirmDialog open={!!del} title="Delete reminder?" message={<>“{del?.title}” will be removed.</>} onCancel={() => setDel(null)} onConfirm={async () => { await reminders.remove(del!.id); setDel(null); }} />
    </div>
  );
}

/* ---------------- Events ---------------- */
interface EvDraft { id?: string; title: string; at: string; location?: string; notes?: string }
function EventsPanel({ events, toast }: { events: ReturnType<typeof useCollection<"events">>; toast: Toast }) {
  const [edit, setEdit] = useState<EvDraft | null>(null);
  const [del, setDel] = useState<CalendarEvent | null>(null);
  const now = nowLocal();
  const upcoming = events.items.filter((e) => e.start >= now).sort((a, b) => a.start.localeCompare(b.start));
  const past = events.items.filter((e) => e.start < now).sort((a, b) => b.start.localeCompare(a.start));
  const row = (e: CalendarEvent, muted?: boolean) => (
    <li key={e.id} className={cn("flex items-start gap-3 p-4", muted && "opacity-60")}>
      <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]" aria-hidden>
        <span className="text-[0.6rem] font-semibold uppercase">{new Date(e.start).toLocaleString(undefined, { month: "short" })}</span>
        <span className="text-lg font-semibold leading-none">{new Date(e.start).getDate()}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="break-words font-medium">{e.title}</p>
        <p className="text-xs text-[var(--muted)]">{fmtDate(e.start, true)}</p>
        {e.location && <p className="mt-0.5 flex items-center gap-1 text-xs text-[var(--muted)]"><MapPin className="h-3 w-3" />{e.location}</p>}
        {e.notes && <p className="mt-1 line-clamp-2 text-sm text-[var(--muted)]">{e.notes}</p>}
      </div>
      <IconButton size="sm" label={`Edit ${e.title}`} onClick={() => setEdit({ id: e.id, title: e.title, at: e.start, location: e.location, notes: e.notes })}><Pencil className="h-4 w-4" /></IconButton>
      <IconButton size="sm" label={`Delete ${e.title}`} onClick={() => setDel(e)}><Trash2 className="h-4 w-4 text-rose-400" /></IconButton>
    </li>
  );
  return (
    <div className="space-y-4">
      <div className="flex justify-end"><Button variant="primary" onClick={() => setEdit({ title: "", at: now, location: "", notes: "" })}><Plus className="h-4 w-4" /> Add event</Button></div>
      {events.items.length === 0 ? <EmptyState icon={<CalendarDays className="h-6 w-6" />} title="No events" description="Add upcoming events, appointments or deadlines." action={<Button variant="primary" onClick={() => setEdit({ title: "", at: now, location: "", notes: "" })}><Plus className="h-4 w-4" /> Add event</Button>} /> : (
        <>
          <section aria-label="Upcoming events"><h2 className="eyebrow mb-2">Upcoming</h2>{upcoming.length ? <ul className="card divide-y divide-[var(--border)]">{upcoming.map((e) => row(e))}</ul> : <p className="text-sm text-[var(--muted)]">Nothing scheduled.</p>}</section>
          {past.length > 0 && <section aria-label="Past events"><h2 className="eyebrow mb-2">Past</h2><ul className="card divide-y divide-[var(--border)]">{past.slice(0, 10).map((e) => row(e, true))}</ul></section>}
        </>
      )}
      <SimpleForm kind="event" draft={edit} onClose={() => setEdit(null)} onSave={async (d) => { await events.save({ id: d.id, title: d.title, start: d.at, location: d.location ?? "", notes: d.notes ?? "" }); toast("Event saved."); setEdit(null); }} />
      <ConfirmDialog open={!!del} title="Delete event?" message={<>“{del?.title}” will be removed.</>} onCancel={() => setDel(null)} onConfirm={async () => { await events.remove(del!.id); setDel(null); }} />
    </div>
  );
}

function SimpleForm({ kind, draft, onClose, onSave }: { kind: "reminder" | "event"; draft: EvDraft | null; onClose: () => void; onSave: (d: EvDraft) => Promise<void> }) {
  const [d, setD] = useState<EvDraft>({ title: "", at: "" });
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (draft) { setD(draft); setErr({}); } }, [draft]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!d.title.trim()) er.title = "A title is required.";
    if (!d.at || isNaN(new Date(d.at).getTime())) er.at = "Choose a date and time.";
    setErr(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try { await onSave({ ...d, title: d.title.trim() }); } finally { setBusy(false); }
  }
  return (
    <Modal open={!!draft} onClose={onClose} title={`${d.id ? "Edit" : "New"} ${kind}`}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <TextField label="Title" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} error={err.title} maxLength={200} />
        <TextField label="Date & time" type="datetime-local" value={d.at} onChange={(e) => setD({ ...d, at: e.target.value })} error={err.at} />
        {kind === "event" && (<><TextField label="Location" value={d.location ?? ""} onChange={(e) => setD({ ...d, location: e.target.value })} maxLength={150} /><TextArea label="Notes" value={d.notes ?? ""} onChange={(e) => setD({ ...d, notes: e.target.value })} rows={3} maxLength={2000} /></>)}
        <ModalFooter><Button onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" loading={busy}>Save {kind}</Button></ModalFooter>
      </form>
    </Modal>
  );
}
