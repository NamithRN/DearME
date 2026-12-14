import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, ArrowUpRight, Bell, BookmarkIcon, CalendarDays, CheckCircle2, CheckSquare, Clock, FolderKanban, KeyRound, NotebookPen, Plus, Settings2, ShieldCheck, Target } from "lucide-react";
import { useData } from "@/context/DataContext";
import { useAuth } from "@/context/AuthContext";
import { useApp, WIDGETS } from "@/context/AppContext";
import { Button, Modal, Toggle } from "@/components/ui";
import { dayStr, fmtDate, greeting, passwordStrength, timeAgo, todayStr } from "@/lib/utils";
import { LAST_BACKUP_KEY } from "@/lib/meta";
import { navigate, type RouteId } from "@/lib/router";
import { cn } from "@/utils/cn";

const STRENGTH_COLORS = ["#f43f5e", "#f97316", "#fbbf24", "#a3e635", "#34d399"];

function Card({ title, icon, children, className, action }: { title: string; icon: React.ReactNode; children: React.ReactNode; className?: string; action?: React.ReactNode }) {
  return (
    <section className={cn("card flex flex-col p-5", className)} aria-label={title}>
      <header className="mb-4 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><span className="text-[var(--accent-text)]">{icon}</span>{title}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}

export default function Dashboard() {
  const { store } = useData();
  const { meta } = useAuth();
  const { settings, update } = useApp();
  const [custom, setCustom] = useState(false);
  const w = settings.widgets;
  const me = store.identity[0];
  const name = (me?.preferredName || me?.fullName || "").split(" ")[0];
  const today = todayStr();
  const nowIso = (() => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); })();

  const stats = [
    { label: "Credentials", value: store.vault.length, icon: KeyRound, to: "vault" as RouteId },
    { label: "Projects", value: store.projects.length, icon: FolderKanban, to: "projects" as RouteId },
    { label: "Notes", value: store.notes.length, icon: NotebookPen, to: "notes" as RouteId },
    { label: "Bookmarks", value: store.bookmarks.length, icon: BookmarkIcon, to: "notes" as RouteId },
    { label: "Open tasks", value: store.tasks.filter((t) => !t.done).length, icon: CheckSquare, to: "productivity" as RouteId },
  ];

  const security = useMemo(() => {
    const scores = store.vault.map((v) => passwordStrength(v.password).score);
    const weak = scores.filter((s) => s < 2).length;
    const counts = new Map<string, number>();
    store.vault.forEach((v) => counts.set(v.password, (counts.get(v.password) ?? 0) + 1));
    const reused = store.vault.filter((v) => (counts.get(v.password) ?? 0) > 1).length;
    const old = store.vault.filter((v) => Date.now() - (v.passwordChangedAt ?? v.createdAt) > 180 * 86400_000).length;
    const dist = [0, 1, 2, 3, 4].map((s) => ({ name: ["Very weak", "Weak", "Fair", "Strong", "Excellent"][s], value: scores.filter((x) => x === s).length })).filter((d) => d.value);
    const lastBackup = Number(localStorage.getItem(LAST_BACKUP_KEY)) || 0;
    const checks = [
      { ok: true, text: "Data encrypted with AES-256-GCM" },
      { ok: settings.autoLockMinutes > 0, text: settings.autoLockMinutes > 0 ? `Auto-lock after ${settings.autoLockMinutes} min` : "Auto-lock is off", to: "settings" as RouteId },
      { ok: (meta?.passkeys.length ?? 0) > 0, text: (meta?.passkeys.length ?? 0) > 0 ? `${meta!.passkeys.length} passkey(s) registered` : "No passkey registered (optional)", to: "settings" as RouteId },
      { ok: weak === 0, text: weak ? `${weak} weak password${weak > 1 ? "s" : ""}` : "No weak passwords", to: "vault" as RouteId },
      { ok: reused === 0, text: reused ? `${reused} reused password${reused > 1 ? "s" : ""}` : "No reused passwords", to: "vault" as RouteId },
      { ok: old === 0, text: old ? `${old} password${old > 1 ? "s" : ""} older than 6 months` : "Passwords are fresh", to: "vault" as RouteId },
      { ok: !!lastBackup && Date.now() - lastBackup < 30 * 86400_000, text: lastBackup ? `Last backup ${timeAgo(lastBackup)}` : "No backup exported yet", to: "settings" as RouteId },
    ];
    const score = Math.round((checks.filter((c) => c.ok).length / checks.length) * 100);
    return { checks, dist, score };
  }, [store.vault, settings.autoLockMinutes, meta]);

  const recent = useMemo(() => {
    const all = [
      ...store.vault.map((i) => ({ id: i.id, title: i.title, kind: "Vault", route: "vault" as RouteId, icon: KeyRound, ts: Math.max(i.accessedAt ?? 0, i.updatedAt) })),
      ...store.notes.map((i) => ({ id: i.id, title: i.title, kind: "Note", route: "notes" as RouteId, icon: NotebookPen, ts: Math.max(i.accessedAt ?? 0, i.updatedAt) })),
      ...store.projects.map((i) => ({ id: i.id, title: i.name, kind: "Project", route: "projects" as RouteId, icon: FolderKanban, ts: Math.max(i.accessedAt ?? 0, i.updatedAt) })),
      ...store.bookmarks.map((i) => ({ id: i.id, title: i.title, kind: "Bookmark", route: "notes" as RouteId, icon: BookmarkIcon, ts: Math.max(i.accessedAt ?? 0, i.updatedAt) })),
    ];
    return all.sort((a, b) => b.ts - a.ts).slice(0, 6);
  }, [store]);

  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (6 - i));
    const key = dayStr(d);
    return {
      day: d.toLocaleDateString(undefined, { weekday: "short" }),
      Tasks: store.tasks.filter((t) => t.completedAt && dayStr(new Date(t.completedAt)) === key).length,
      Goals: store.goals.filter((g) => g.date === key && g.done).length,
    };
  }), [store.tasks, store.goals]);
  const weekTotal = week.reduce((a, d) => a + d.Tasks + d.Goals, 0);

  const todayGoals = store.goals.filter((g) => g.date === today);
  const focusTasks = store.tasks.filter((t) => !t.done && (t.priority === "high" || (t.due && t.due <= today))).slice(0, 4);
  const dueReminders = store.reminders.filter((r) => !r.done && r.at <= nowIso);
  const nextEvents = store.events.filter((e) => e.start >= nowIso).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 3);
  const activeProjects = store.projects.filter((p) => p.status === "active").sort((a, b) => (a.deadline || "9999").localeCompare(b.deadline || "9999")).slice(0, 4);

  const quick: { label: string; icon: typeof Plus; route: RouteId; action: string }[] = [
    { label: "Add credential", icon: KeyRound, route: "vault", action: "new" },
    { label: "New note", icon: NotebookPen, route: "notes", action: "new" },
    { label: "Save bookmark", icon: BookmarkIcon, route: "notes", action: "bookmark" },
    { label: "Add task", icon: CheckSquare, route: "productivity", action: "task" },
    { label: "New project", icon: FolderKanban, route: "projects", action: "new" },
  ];

  const tick = { fill: "currentColor", fontSize: 12 };
  const tip = { contentStyle: { background: "var(--surface-solid)", border: "1px solid var(--border-strong)", borderRadius: 12, fontSize: 12, color: "var(--text)" }, cursor: { fill: "rgba(139,92,246,0.08)" } };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">{new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</p>
          <h1 className="display mt-1 text-3xl font-semibold sm:text-4xl">{greeting()}{name ? `, ${name}` : ""}.</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">{me ? "Here is everything about you, in one private space." : <>Start by adding your details in <a className="text-[var(--accent-text)] underline" href="#/identity">My Identity</a>.</>}</p>
        </div>
        <Button onClick={() => setCustom(true)}><Settings2 className="h-4 w-4" /> Customize</Button>
      </div>

      <nav aria-label="Quick actions" className="flex gap-2 overflow-x-auto pb-1">
        {quick.map((q) => (
          <button key={q.label} onClick={() => navigate(q.route, "", q.action)} className="btn btn-sm shrink-0"><q.icon className="h-3.5 w-3.5 text-[var(--accent-text)]" />{q.label}</button>
        ))}
      </nav>

      {w.stats && (
        <section aria-label="Overview" className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {stats.map((s) => (
            <button key={s.label} onClick={() => navigate(s.to)} className="card card-hover group p-4 text-left">
              <div className="flex items-center justify-between text-[var(--muted)]"><s.icon className="h-4 w-4" /><ArrowUpRight className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100" /></div>
              <p className="display mt-3 text-3xl font-semibold">{s.value}</p>
              <p className="text-xs text-[var(--muted)]">{s.label}</p>
            </button>
          ))}
        </section>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        {w.security && (
          <Card title="Security status" icon={<ShieldCheck className="h-4 w-4" />} className="lg:row-span-2" action={<span className={cn("badge", security.score >= 80 ? "text-emerald-400" : security.score >= 50 ? "text-amber-400" : "text-rose-400")}>{security.score}%</span>}>
            {security.dist.length > 0 && (
              <div className="mb-3 flex items-center gap-4">
                <div className="h-24 w-24 shrink-0" role="img" aria-label={`Password strength: ${security.dist.map((d) => `${d.value} ${d.name}`).join(", ")}`}>
                  <ResponsiveContainer><PieChart><Pie data={security.dist} dataKey="value" innerRadius={28} outerRadius={44} paddingAngle={3} stroke="none">{security.dist.map((d) => <Cell key={d.name} fill={STRENGTH_COLORS[["Very weak", "Weak", "Fair", "Strong", "Excellent"].indexOf(d.name)]} />)}</Pie></PieChart></ResponsiveContainer>
                </div>
                <ul className="space-y-0.5 text-xs text-[var(--muted)]">{security.dist.map((d) => <li key={d.name} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: STRENGTH_COLORS[["Very weak", "Weak", "Fair", "Strong", "Excellent"].indexOf(d.name)] }} />{d.value} {d.name.toLowerCase()}</li>)}</ul>
              </div>
            )}
            <ul className="space-y-1">
              {security.checks.map((c) => (
                <li key={c.text}>
                  <button disabled={!c.to} onClick={() => c.to && navigate(c.to)} className="flex w-full items-start gap-2.5 rounded-lg px-1.5 py-1.5 text-left text-sm hover:bg-[var(--surface-hover)] disabled:cursor-default disabled:hover:bg-transparent">
                    {c.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-label="OK" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-label="Needs attention" />}
                    <span>{c.text}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {w.productivity && (
          <Card title="Last 7 days" icon={<Clock className="h-4 w-4" />} className="lg:col-span-2" action={<span className="text-xs text-[var(--muted)]">{weekTotal} completed</span>}>
            {weekTotal === 0 ? <p className="py-10 text-center text-sm text-[var(--muted)]">Complete tasks and goals to see your momentum here.</p> : (
              <div className="h-48 text-[var(--muted)]" role="img" aria-label={`Completed tasks and goals per day: ${week.map((d) => `${d.day} ${d.Tasks + d.Goals}`).join(", ")}`}>
                <ResponsiveContainer>
                  <BarChart data={week} margin={{ left: -24, right: 4, top: 4 }}>
                    <CartesianGrid vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="day" tick={tick} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={tick} axisLine={false} tickLine={false} />
                    <Tooltip {...tip} />
                    <Bar dataKey="Tasks" stackId="a" fill="#8b5cf6" radius={[0, 0, 4, 4]} />
                    <Bar dataKey="Goals" stackId="a" fill="#c4b5fd" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        )}

        {w.today && (
          <Card title="Today's focus" icon={<Target className="h-4 w-4" />}>
            <ul className="space-y-2 text-sm">
              {dueReminders.map((r) => <li key={r.id} className="flex items-center gap-2 text-amber-400"><Bell className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{r.title}</span></li>)}
              {todayGoals.map((g) => <li key={g.id} className="flex items-center gap-2"><Target className={cn("h-3.5 w-3.5 shrink-0", g.done ? "text-emerald-400" : "text-[var(--muted)]")} /><span className={cn("truncate", g.done && "text-[var(--muted)] line-through")}>{g.title}</span></li>)}
              {focusTasks.map((t) => <li key={t.id} className="flex items-center gap-2"><CheckSquare className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" /><span className="truncate">{t.title}</span></li>)}
              {nextEvents.map((e) => <li key={e.id} className="flex items-center gap-2"><CalendarDays className="h-3.5 w-3.5 shrink-0 text-[var(--accent-text)]" /><span className="truncate">{e.title}</span><span className="ml-auto shrink-0 text-xs text-[var(--muted)]">{fmtDate(e.start, true)}</span></li>)}
              {!dueReminders.length && !todayGoals.length && !focusTasks.length && !nextEvents.length && <li className="py-4 text-center text-[var(--muted)]">Nothing planned. <button className="text-[var(--accent-text)] underline" onClick={() => navigate("productivity")}>Plan your day</button></li>}
            </ul>
          </Card>
        )}

        {w.projects && (
          <Card title="Active projects" icon={<FolderKanban className="h-4 w-4" />}>
            {activeProjects.length === 0 ? <p className="py-4 text-center text-sm text-[var(--muted)]">No active projects.</p> : (
              <ul className="space-y-2.5">{activeProjects.map((p) => (
                <li key={p.id}><button onClick={() => navigate("projects", p.name)} className="w-full rounded-lg px-1.5 py-1 text-left hover:bg-[var(--surface-hover)]"><p className="truncate text-sm font-medium">{p.name}</p><p className="text-xs text-[var(--muted)]">{p.deadline ? `Due ${fmtDate(p.deadline)}` : "No deadline"}{p.tech.length ? ` · ${p.tech.slice(0, 3).join(", ")}` : ""}</p></button></li>
              ))}</ul>
            )}
          </Card>
        )}

        {w.recent && (
          <Card title="Recently accessed" icon={<Clock className="h-4 w-4" />} className="lg:col-span-3">
            {recent.length === 0 ? <p className="py-4 text-center text-sm text-[var(--muted)]">Items you create or open will appear here.</p> : (
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {recent.map((r) => (
                  <li key={r.kind + r.id}>
                    <button onClick={() => navigate(r.route, r.title)} className="flex w-full items-center gap-3 rounded-xl border border-[var(--border)] px-3 py-2.5 text-left transition hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)]">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-text)]"><r.icon className="h-4 w-4" /></span>
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{r.title}</span><span className="block text-xs text-[var(--muted)]">{r.kind} · {timeAgo(r.ts)}</span></span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
      </div>

      <Modal open={custom} onClose={() => setCustom(false)} title="Customize dashboard" description="Choose which widgets to show." size="sm">
        <div className="divide-y divide-[var(--border)]">
          {WIDGETS.map((x) => <Toggle key={x.id} label={x.label} checked={w[x.id]} onChange={(v) => update({ widgets: { ...w, [x.id]: v } })} />)}
        </div>
      </Modal>
    </div>
  );
}
