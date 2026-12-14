import { useState, type FormEvent } from "react";
import { Cake, Copy, ExternalLink, Mail, MapPin, Pencil, Phone, Plus, Briefcase, Trash2, UserRound, Link2, ListPlus } from "lucide-react";
import { useCollection } from "@/context/DataContext";
import { useApp } from "@/context/AppContext";
import { Button, EmptyState, IconButton, Modal, ModalFooter, PageHeader, TextArea, TextField } from "@/components/ui";
import { copyToClipboard, fmtDate, normalizeUrl, safeUrl, uid } from "@/lib/utils";
import type { Identity as IdentityT, LabeledValue } from "@/types";

type Draft = Omit<IdentityT, "id" | "createdAt" | "updatedAt" | "accessedAt">;
const blank: Draft = { fullName: "", preferredName: "", dob: "", location: "", occupation: "", bio: "", emails: [], phones: [], socials: [], custom: [] };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^[+\d][\d\s().-]{4,24}$/;

function age(dob: string) {
  const d = new Date(dob + "T00:00");
  if (isNaN(d.getTime())) return null;
  const n = new Date();
  let a = n.getFullYear() - d.getFullYear();
  if (n.getMonth() < d.getMonth() || (n.getMonth() === d.getMonth() && n.getDate() < d.getDate())) a--;
  return a >= 0 ? a : null;
}

export default function Identity() {
  const { items, save } = useCollection("identity");
  const { toast } = useApp();
  const me = items[0];
  const [editing, setEditing] = useState(false);

  const copy = async (v: string) => toast((await copyToClipboard(v, 0)) ? "Copied." : "Clipboard access was denied.", "info");

  return (
    <div>
      <PageHeader title="My Identity" description="Your personal details, kept encrypted and under your control." icon={<UserRound className="h-5 w-5" />} actions={me && <Button variant="primary" onClick={() => setEditing(true)}><Pencil className="h-4 w-4" /> Edit</Button>} />

      {!me ? (
        <EmptyState icon={<UserRound className="h-6 w-6" />} title="Tell DearME who you are" description="Add your name, contact details, social links and a short bio. Everything is stored encrypted on this device." action={<Button variant="primary" onClick={() => setEditing(true)}><Plus className="h-4 w-4" /> Set up identity</Button>} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <section className="card p-6 lg:col-span-1">
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-[var(--accent-soft)] text-3xl font-semibold text-[var(--accent-text)] display" aria-hidden>
              {(me.preferredName || me.fullName || "?").slice(0, 1).toUpperCase()}
            </div>
            <h2 className="display mt-4 text-2xl font-semibold">{me.fullName || "Unnamed"}</h2>
            {me.preferredName && <p className="text-sm text-[var(--muted)]">Goes by {me.preferredName}</p>}
            <dl className="mt-5 space-y-3 text-sm">
              {me.dob && <Row icon={<Cake className="h-4 w-4" />} label="Born">{fmtDate(me.dob)}{age(me.dob) !== null && ` · ${age(me.dob)} years`}</Row>}
              {me.location && <Row icon={<MapPin className="h-4 w-4" />} label="Location">{me.location}</Row>}
              {me.occupation && <Row icon={<Briefcase className="h-4 w-4" />} label="Occupation">{me.occupation}</Row>}
            </dl>
            {me.bio && (<><h3 className="eyebrow mt-6 mb-2">Biography</h3><p className="whitespace-pre-wrap text-sm leading-relaxed">{me.bio}</p></>)}
          </section>

          <div className="space-y-4 lg:col-span-2">
            <ValueList title="Email addresses" icon={<Mail className="h-4 w-4" />} items={me.emails} onCopy={copy} href={(v) => `mailto:${v}`} />
            <ValueList title="Phone numbers" icon={<Phone className="h-4 w-4" />} items={me.phones} onCopy={copy} href={(v) => `tel:${v.replace(/[^\d+]/g, "")}`} />
            <ValueList title="Social links" icon={<Link2 className="h-4 w-4" />} items={me.socials} onCopy={copy} href={(v) => safeUrl(v)} external />
            <ValueList title="Custom information" icon={<ListPlus className="h-4 w-4" />} items={me.custom} onCopy={copy} />
          </div>
        </div>
      )}

      <IdentityForm open={editing} initial={me} onClose={() => setEditing(false)} onSave={async (d) => { await save({ ...d, id: "identity" }); toast("Identity saved."); setEditing(false); }} />
    </div>
  );
}

function Row({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 text-[var(--muted)]" aria-hidden>{icon}</span>
      <div><dt className="eyebrow">{label}</dt><dd className="mt-0.5">{children}</dd></div>
    </div>
  );
}

function ValueList({ title, icon, items, onCopy, href, external }: { title: string; icon: React.ReactNode; items: LabeledValue[]; onCopy: (v: string) => void; href?: (v: string) => string | null; external?: boolean }) {
  return (
    <section className="card p-5">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold"><span className="text-[var(--accent-text)]">{icon}</span>{title}</h3>
      {items.length === 0 ? <p className="text-sm text-[var(--muted)]">Nothing added yet.</p> : (
        <ul className="divide-y divide-[var(--border)]">
          {items.map((it) => {
            const link = href?.(it.value);
            return (
              <li key={it.id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-[var(--muted)]">{it.label}</p>
                  {link ? <a href={link} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="block truncate text-sm hover:text-[var(--accent-text)]">{it.value}</a> : <p className="truncate text-sm">{it.value}</p>}
                </div>
                {external && link && <a href={link} target="_blank" rel="noopener noreferrer" aria-label={`Open ${it.label}`} className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--muted)] hover:text-[var(--text)]"><ExternalLink className="h-4 w-4" /></a>}
                <IconButton size="sm" label={`Copy ${it.label}`} onClick={() => onCopy(it.value)}><Copy className="h-4 w-4" /></IconButton>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function ListEditor({ legend, items, onChange, labelPh, valuePh, defaultLabel, valueType, errors }: { legend: string; items: LabeledValue[]; onChange: (v: LabeledValue[]) => void; labelPh: string; valuePh: string; defaultLabel: string; valueType?: string; errors: Record<string, string> }) {
  const patch = (id: string, p: Partial<LabeledValue>) => onChange(items.map((i) => (i.id === id ? { ...i, ...p } : i)));
  return (
    <fieldset className="space-y-3">
      <legend className="mb-2 flex w-full items-center justify-between text-sm font-semibold">
        {legend}
        <Button size="sm" onClick={() => onChange([...items, { id: uid(), label: defaultLabel, value: "" }])}><Plus className="h-3.5 w-3.5" /> Add</Button>
      </legend>
      {items.map((it, n) => (
        <div key={it.id} className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[10rem_1fr_auto]">
          <input aria-label={`${legend} label ${n + 1}`} className="input" value={it.label} placeholder={labelPh} maxLength={40} onChange={(e) => patch(it.id, { label: e.target.value })} />
          <IconButton className="sm:order-3" label={`Remove ${legend} ${n + 1}`} onClick={() => onChange(items.filter((i) => i.id !== it.id))}><Trash2 className="h-4 w-4 text-rose-400" /></IconButton>
          <div className="col-span-2 sm:col-span-1 sm:order-2">
            <input aria-label={`${legend} value ${n + 1}`} aria-invalid={!!errors[it.id]} type={valueType} className="input" value={it.value} placeholder={valuePh} maxLength={300} onChange={(e) => patch(it.id, { value: e.target.value })} />
            {errors[it.id] && <p role="alert" className="mt-1 text-xs text-rose-400">{errors[it.id]}</p>}
          </div>
        </div>
      ))}
    </fieldset>
  );
}

function IdentityForm({ open, initial, onClose, onSave }: { open: boolean; initial?: IdentityT; onClose: () => void; onSave: (d: Draft) => Promise<void> }) {
  const [d, setD] = useState<Draft>(blank);
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [seen, setSeen] = useState(false);
  if (open && !seen) { setSeen(true); setD(initial ? { ...blank, ...initial } : blank); setErr({}); }
  if (!open && seen) setSeen(false);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!d.fullName.trim()) er.fullName = "Your full name is required.";
    if (d.dob && (isNaN(new Date(d.dob).getTime()) || new Date(d.dob) > new Date())) er.dob = "Enter a valid date of birth in the past.";
    d.emails.forEach((x) => { if (!EMAIL.test(x.value.trim())) er[x.id] = "Enter a valid email address."; });
    d.phones.forEach((x) => { if (!PHONE.test(x.value.trim())) er[x.id] = "Enter a valid phone number."; });
    d.socials.forEach((x) => { if (!safeUrl(normalizeUrl(x.value))) er[x.id] = "Enter a valid http(s) URL."; });
    d.custom.forEach((x) => { if (!x.label.trim() || !x.value.trim()) er[x.id] = "Both label and value are required."; });
    setErr(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      await onSave({ ...d, fullName: d.fullName.trim(), socials: d.socials.map((s) => ({ ...s, value: normalizeUrl(s.value) })), emails: d.emails.map((x) => ({ ...x, value: x.value.trim() })), phones: d.phones.map((x) => ({ ...x, value: x.value.trim() })) });
    } finally { setBusy(false); }
  }

  return (
    <Modal open={open} onClose={onClose} title="Edit identity" size="lg">
      <form onSubmit={submit} className="space-y-6" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Full name" value={d.fullName} onChange={(e) => set("fullName", e.target.value)} error={err.fullName} maxLength={100} autoComplete="off" />
          <TextField label="Preferred name" value={d.preferredName} onChange={(e) => set("preferredName", e.target.value)} maxLength={60} />
          <TextField label="Date of birth" type="date" value={d.dob} onChange={(e) => set("dob", e.target.value)} error={err.dob} />
          <TextField label="Occupation" value={d.occupation} onChange={(e) => set("occupation", e.target.value)} maxLength={100} />
          <TextField label="Location" wrapperClassName="sm:col-span-2" value={d.location} onChange={(e) => set("location", e.target.value)} maxLength={100} />
        </div>
        <TextArea label="Biography" value={d.bio} onChange={(e) => set("bio", e.target.value)} maxLength={2000} rows={4} />
        <ListEditor legend="Email addresses" items={d.emails} onChange={(v) => set("emails", v)} labelPh="Label" valuePh="name@example.com" defaultLabel="Personal" valueType="email" errors={err} />
        <ListEditor legend="Phone numbers" items={d.phones} onChange={(v) => set("phones", v)} labelPh="Label" valuePh="+1 555 000 1234" defaultLabel="Mobile" valueType="tel" errors={err} />
        <ListEditor legend="Social links" items={d.socials} onChange={(v) => set("socials", v)} labelPh="Platform" valuePh="https://…" defaultLabel="LinkedIn" errors={err} />
        <ListEditor legend="Custom fields" items={d.custom} onChange={(v) => set("custom", v)} labelPh="Field name" valuePh="Value" defaultLabel="" errors={err} />
        <ModalFooter>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" loading={busy}>Save identity</Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
