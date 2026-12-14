import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { Eye, EyeOff, Loader2, Search, X } from "lucide-react";
import { cn } from "@/utils/cn";
import { passwordStrength } from "@/lib/utils";

/* ---------- Buttons ---------- */
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "default" | "primary" | "danger" | "danger-solid" | "ghost"; size?: "md" | "sm"; loading?: boolean };
export function Button({ variant = "default", size = "md", loading, className, children, disabled, type = "button", ...rest }: BtnProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn("btn", variant === "primary" && "btn-primary", variant === "danger" && "btn-danger", variant === "danger-solid" && "btn-danger-solid", variant === "ghost" && "btn-ghost", size === "sm" && "btn-sm", className)}
      {...rest}
    >
      {loading && <Loader2 className="spin h-4 w-4" aria-hidden />}
      {children}
    </button>
  );
}

export function IconButton({ label, children, className, size = "md", variant = "ghost", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; size?: "md" | "sm"; variant?: BtnProps["variant"] }) {
  return (
    <Button aria-label={label} title={label} variant={variant} size={size} className={cn("btn-icon", className)} {...rest}>
      {children}
    </Button>
  );
}

/* ---------- Form fields ---------- */
export function Field({ label, hint, error, children, htmlFor, className }: { label: string; hint?: string; error?: string; children: ReactNode; htmlFor?: string; className?: string }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={htmlFor} className="block text-[0.8125rem] font-medium text-[var(--text)]">{label}</label>
      {children}
      {error ? <p role="alert" className="text-xs text-rose-400">{error}</p> : hint ? <p className="text-xs text-[var(--muted)]">{hint}</p> : null}
    </div>
  );
}

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: string; wrapperClassName?: string };
export function TextField({ label, hint, error, wrapperClassName, className, id, ...rest }: TextFieldProps) {
  const gen = useId();
  const fid = id ?? gen;
  return (
    <Field label={label} hint={hint} error={error} htmlFor={fid} className={wrapperClassName}>
      <input id={fid} aria-invalid={!!error} className={cn("input", className)} {...rest} />
    </Field>
  );
}

export function TextArea({ label, hint, error, className, id, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string; error?: string }) {
  const gen = useId();
  const fid = id ?? gen;
  return (
    <Field label={label} hint={hint} error={error} htmlFor={fid}>
      <textarea id={fid} aria-invalid={!!error} className={cn("input", className)} {...rest} />
    </Field>
  );
}

export function SelectField({ label, hint, error, className, id, children, wrapperClassName, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { label: string; hint?: string; error?: string; wrapperClassName?: string }) {
  const gen = useId();
  const fid = id ?? gen;
  return (
    <Field label={label} hint={hint} error={error} htmlFor={fid} className={wrapperClassName}>
      <select id={fid} className={cn("input", className)} {...rest}>{children}</select>
    </Field>
  );
}

export function SecretField({ label, value, onChange, error, hint, autoComplete = "off", id, placeholder }: { label: string; value: string; onChange: (v: string) => void; error?: string; hint?: string; autoComplete?: string; id?: string; placeholder?: string }) {
  const [show, setShow] = useState(false);
  const gen = useId();
  const fid = id ?? gen;
  return (
    <Field label={label} error={error} hint={hint} htmlFor={fid}>
      <div className="relative">
        <input id={fid} type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} aria-invalid={!!error} placeholder={placeholder} spellCheck={false} autoCapitalize="off" className="input pr-11 font-mono" />
        <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? `Hide ${label}` : `Show ${label}`} aria-pressed={show} className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--muted)] hover:text-[var(--text)]">
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </Field>
  );
}

export function SearchInput({ value, onChange, placeholder, label = "Search", className }: { value: string; onChange: (v: string) => void; placeholder?: string; label?: string; className?: string }) {
  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" aria-hidden />
      <input type="search" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder ?? "Search…"} className="input pl-9" />
    </div>
  );
}

export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-1.5">
      <span className="min-w-0">
        <span className="block text-sm font-medium">{label}</span>
        {description && <span className="block text-xs text-[var(--muted)]">{description}</span>}
      </span>
      <span className="relative inline-flex shrink-0">
        <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
        <span className="h-6 w-11 rounded-full border border-[var(--border-strong)] bg-[var(--surface-solid)] transition peer-checked:border-transparent peer-checked:bg-[var(--accent-strong)] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--accent)]" />
        <span className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex max-w-full overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)} className={cn("inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-medium transition", value === o.value ? "bg-[var(--accent-strong)] text-white shadow" : "text-[var(--muted)] hover:text-[var(--text)]")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- Strength meter ---------- */
export function StrengthMeter({ password }: { password: string }) {
  const s = passwordStrength(password);
  const colors = ["bg-rose-500", "bg-orange-500", "bg-amber-400", "bg-lime-400", "bg-emerald-400"];
  if (!password) return null;
  return (
    <div aria-live="polite" className="space-y-1.5">
      <div className="flex gap-1" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={cn("h-1.5 flex-1 rounded-full transition-colors", i < Math.max(s.score, 1) ? colors[s.score] : "bg-[var(--border-strong)]")} />
        ))}
      </div>
      <p className="text-xs text-[var(--muted)]"><span className="font-medium text-[var(--text)]">{s.label}</span> · ~{s.bits} bits · {s.hint}</p>
    </div>
  );
}

/* ---------- Layout bits ---------- */
export function PageHeader({ title, description, actions, icon }: { title: string; description?: string; actions?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 items-center gap-3.5">
        {icon && <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)]">{icon}</span>}
        <div className="min-w-0">
          <h1 className="display truncate text-2xl font-semibold sm:text-3xl">{title}</h1>
          {description && <p className="mt-0.5 text-sm text-[var(--muted)]">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon, title, description, action }: { icon: ReactNode; title: string; description: string; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-14 text-center">
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)]">{icon}</span>
      <h3 className="display text-lg font-semibold">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-[var(--muted)]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-2 py-16 text-sm text-[var(--muted)]">
      <Loader2 className="spin h-5 w-5" aria-hidden /> {label}…
    </div>
  );
}

export function Tag({ children, onRemove }: { children: ReactNode; onRemove?: () => void }) {
  return (
    <span className="badge badge-accent">
      {children}
      {onRemove && (
        <button type="button" aria-label="Remove" onClick={onRemove} className="-mr-1 rounded-full hover:text-white"><X className="h-3 w-3" /></button>
      )}
    </span>
  );
}

/* ---------- Modal ---------- */
const FOCUSABLE = 'a[href],button:not([disabled]),textarea:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

export function Modal({ open, onClose, title, description, children, size = "md" }: { open: boolean; onClose: () => void; title: string; description?: string; children: ReactNode; size?: "sm" | "md" | "lg" | "xl" }) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const panel = ref.current;
    const first = panel?.querySelector<HTMLElement>("[data-autofocus], input:not([type=hidden]), textarea, select") ?? panel?.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current();
      }
      if (e.key === "Tab" && panel) {
        const els = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null);
        if (!els.length) return;
        const a = els[0];
        const z = els[els.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.body.style.overflow = overflow;
      prev?.focus?.();
    };
  }, [open]);

  if (!open) return null;
  const widths = { sm: "sm:max-w-md", md: "sm:max-w-xl", lg: "sm:max-w-3xl", xl: "sm:max-w-5xl" };
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-6">
      <div className="modal-backdrop absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} className={cn("modal-panel relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-[var(--border-strong)] bg-[var(--surface-solid)] shadow-2xl sm:rounded-3xl", widths[size])}>
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 id={titleId} className="display text-xl font-semibold">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-[var(--muted)]">{description}</p>}
          </div>
          <IconButton label="Close dialog" onClick={onClose} size="sm"><X className="h-4 w-4" /></IconButton>
        </div>
        <div className="overflow-y-auto px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6">{children}</div>
      </div>
    </div>
  );
}

export function ModalFooter({ children }: { children: ReactNode }) {
  return <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{children}</div>;
}

export function ConfirmDialog({ open, title, message, confirmLabel = "Delete", onConfirm, onCancel, requireText }: { open: boolean; title: string; message: ReactNode; confirmLabel?: string; onConfirm: () => void | Promise<void>; onCancel: () => void; requireText?: string }) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setTyped(""); }, [open]);
  const ok = !requireText || typed.trim() === requireText;
  return (
    <Modal open={open} onClose={onCancel} title={title} size="sm">
      <div className="space-y-4 text-sm text-[var(--muted)]">
        <div>{message}</div>
        {requireText && (
          <TextField label={`Type “${requireText}” to confirm`} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
        )}
      </div>
      <ModalFooter>
        <Button onClick={onCancel} data-autofocus>Cancel</Button>
        <Button variant="danger-solid" disabled={!ok} loading={busy} onClick={async () => { setBusy(true); try { await onConfirm(); } finally { setBusy(false); } }}>{confirmLabel}</Button>
      </ModalFooter>
    </Modal>
  );
}
