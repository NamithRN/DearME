import { ExternalLink, Heart, Info, Lock, Scale } from "lucide-react";
import { Logo, GithubMark } from "@/components/Logo";
import { PageHeader } from "@/components/ui";
import { ACKNOWLEDGEMENTS, APP_VERSION, CHANGELOG, DEVELOPER, TAGLINE } from "@/lib/meta";

export default function About() {
  return (
    <div className="space-y-5">
      <PageHeader title="About DearME" icon={<Info className="h-5 w-5" />} />

      <section className="card flex flex-col items-center gap-5 p-8 text-center sm:flex-row sm:text-left">
        <Logo size={96} className="shrink-0 drop-shadow-[0_12px_32px_rgba(139,92,246,0.35)]" />
        <div>
          <h2 className="display text-3xl font-semibold">DearME <span className="badge badge-accent ml-1 align-middle">v{APP_VERSION}</span></h2>
          <p className="mt-1 text-[var(--muted)]">{TAGLINE}</p>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-[var(--muted)]">A private, local-first personal hub that brings your identity, credentials, projects, repositories, notes and tasks into one encrypted space on your own device. No accounts. No servers. No tracking.</p>
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <section className="card p-6">
          <h2 className="eyebrow mb-3">Created by</h2>
          <p className="display text-2xl font-semibold">{DEVELOPER.name}</p>
          <p className="mt-1 text-sm text-[var(--muted)]">Designed and engineered DearME as a privacy-first workspace for people who build things.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a className="btn btn-sm" href={DEVELOPER.portfolio} target="_blank" rel="noopener noreferrer">Portfolio <ExternalLink className="h-3.5 w-3.5" /></a>
            <a className="btn btn-sm" href={DEVELOPER.github} target="_blank" rel="noopener noreferrer"><GithubMark className="h-3.5 w-3.5" /> GitHub <ExternalLink className="h-3.5 w-3.5" /></a>
          </div>
        </section>

        <section className="card p-6">
          <h2 className="eyebrow mb-3 flex items-center gap-1.5"><Lock className="h-3.5 w-3.5" /> Security design</h2>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-[var(--muted)]">
            <li>AES-256-GCM with a fresh random nonce for every record.</li>
            <li>PBKDF2-SHA256, 600,000 iterations, unique random salt.</li>
            <li>Random data key wrapped by your password and by each passkey (WebAuthn PRF).</li>
            <li>Strict Content-Security-Policy; Markdown rendered without raw HTML.</li>
            <li>Honest limits: DearME can't protect an already-compromised device or browser.</li>
          </ul>
        </section>
      </div>

      <section className="card p-6">
        <h2 className="eyebrow mb-4">Changelog</h2>
        {CHANGELOG.map((c) => (
          <article key={c.version} className="mb-4 last:mb-0">
            <h3 className="font-semibold">v{c.version} <span className="ml-2 text-xs font-normal text-[var(--muted)]">{c.date}</span></h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[var(--muted)]">{c.notes.map((n) => <li key={n}>{n}</li>)}</ul>
          </article>
        ))}
      </section>

      <section className="card p-6">
        <h2 className="eyebrow mb-4 flex items-center gap-1.5"><Scale className="h-3.5 w-3.5" /> Open-source acknowledgements</h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {ACKNOWLEDGEMENTS.map((a) => (
            <li key={a.name}><a href={a.url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between rounded-xl border border-[var(--border)] px-3.5 py-2.5 text-sm transition hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)]"><span>{a.name}</span><span className="text-xs text-[var(--muted)]">{a.license}</span></a></li>
          ))}
        </ul>
        <p className="mt-5 flex items-center gap-1.5 text-xs text-[var(--muted)]">Made with <Heart className="h-3.5 w-3.5 fill-current text-rose-400" /> by {DEVELOPER.name}</p>
      </section>
    </div>
  );
}
