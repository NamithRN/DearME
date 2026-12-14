import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Download, Fingerprint, KeyRound, Laptop, Monitor, Moon, Settings as SettingsIcon, ShieldAlert, ShieldCheck, Smartphone, Sun, Trash2, Upload, Usb } from "lucide-react";
import { useApp, type ThemeMode } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { Button, ConfirmDialog, IconButton, Modal, ModalFooter, PageHeader, SecretField, Segmented, SelectField, StrengthMeter } from "@/components/ui";
import { downloadFile, fmtDate, passwordStrength, timeAgo } from "@/lib/utils";
import { platformAuthenticatorAvailable, webAuthnSupported } from "@/lib/webauthn";
import { LAST_BACKUP_KEY } from "@/lib/meta";

function Section({ title, description, icon, children, danger }: { title: string; description?: string; icon: ReactNode; children: ReactNode; danger?: boolean }) {
  return (
    <section className={`card p-5 sm:p-6 ${danger ? "border-rose-500/30" : ""}`} aria-labelledby={`s-${title.replace(/\W/g, "")}`}>
      <h2 id={`s-${title.replace(/\W/g, "")}`} className="flex items-center gap-2.5 text-lg font-semibold"><span className={danger ? "text-rose-400" : "text-[var(--accent-text)]"}>{icon}</span>{title}</h2>
      {description && <p className="mt-1 text-sm text-[var(--muted)]">{description}</p>}
      <div className="mt-5 space-y-5">{children}</div>
    </section>
  );
}

export default function Settings() {
  const { settings, update, toast, canInstall, install, installed } = useApp();
  const { meta, changePassword, addPasskey, removePasskey, exportBackup, restoreBackup, verifyPassword, wipe, lock } = useAuth();
  const { store } = useData();

  const [platform, setPlatform] = useState<boolean | null>(null);
  useEffect(() => { platformAuthenticatorAvailable().then(setPlatform); }, []);
  const webauthn = webAuthnSupported();

  /* master password */
  const [cur, setCur] = useState(""); const [n1, setN1] = useState(""); const [n2, setN2] = useState("");
  const [pwErr, setPwErr] = useState(""); const [pwBusy, setPwBusy] = useState(false);
  async function submitPw(e: FormEvent) {
    e.preventDefault();
    setPwErr("");
    if (n1.length < 10) return setPwErr("New password must be at least 10 characters.");
    if (passwordStrength(n1).score < 2) return setPwErr("New password is too easy to guess.");
    if (n1 !== n2) return setPwErr("New passwords do not match.");
    if (n1 === cur) return setPwErr("New password must differ from the current one.");
    setPwBusy(true);
    try { await changePassword(cur, n1); setCur(""); setN1(""); setN2(""); toast("Master password changed."); }
    catch (err) { setPwErr(err instanceof Error ? err.message : "Could not change password."); }
    finally { setPwBusy(false); }
  }

  /* passkeys */
  const [pkLabel, setPkLabel] = useState("");
  const [pkBusy, setPkBusy] = useState<"" | "platform" | "external">("");
  const [pkErr, setPkErr] = useState("");
  const [pkDel, setPkDel] = useState<string | null>(null);
  async function register(external: boolean) {
    setPkErr(""); setPkBusy(external ? "external" : "platform");
    try {
      await addPasskey(pkLabel.trim() || (external ? "Security key" : "This device"), external);
      setPkLabel(""); toast("Passkey registered. You can now unlock with it.");
    } catch (err) {
      const e = err as Error;
      setPkErr(e.name === "NotAllowedError" ? "The request was cancelled or timed out." : e.name === "InvalidStateError" ? "This authenticator is already registered." : e.message);
    } finally { setPkBusy(""); }
  }

  /* backup */
  const fileRef = useRef<HTMLInputElement>(null);
  const [pendingFile, setPendingFile] = useState<string | null>(null);
  const [lastBackup, setLastBackup] = useState(Number(localStorage.getItem(LAST_BACKUP_KEY)) || 0);
  async function doExport() {
    try {
      downloadFile(`dearme-backup-${new Date().toISOString().slice(0, 10)}.json`, await exportBackup());
      localStorage.setItem(LAST_BACKUP_KEY, String(Date.now())); setLastBackup(Date.now());
      toast("Encrypted backup downloaded.");
    } catch (err) { toast(err instanceof Error ? err.message : "Export failed.", "error"); }
  }
  const [plainOpen, setPlainOpen] = useState(false);
  const [plainPw, setPlainPw] = useState(""); const [plainErr, setPlainErr] = useState("");
  async function plainExport(e: FormEvent) {
    e.preventDefault();
    if (!(await verifyPassword(plainPw))) return setPlainErr("Incorrect master password.");
    downloadFile(`dearme-PLAINTEXT-export-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ app: "DearME", exportedAt: new Date().toISOString(), data: store }, null, 2));
    setPlainOpen(false); setPlainPw(""); setPlainErr("");
    toast("Unencrypted export downloaded. Store it somewhere safe and delete it when done.", "info");
  }

  const [wipeOpen, setWipeOpen] = useState(false);

  return (
    <div className="space-y-5">
      <PageHeader title="Settings" description="Appearance, security, backups and privacy." icon={<SettingsIcon className="h-5 w-5" />} />

      <Section title="Appearance" icon={<Sun className="h-5 w-5" />}>
        <Segmented<ThemeMode> label="Theme" value={settings.theme} onChange={(theme) => update({ theme })} options={[
          { value: "light", label: <><Sun className="h-4 w-4" />Light</> }, { value: "dark", label: <><Moon className="h-4 w-4" />Dark</> }, { value: "system", label: <><Monitor className="h-4 w-4" />System</> },
        ]} />
      </Section>

      <Section title="Security" icon={<ShieldCheck className="h-5 w-5" />} description="Controls for how and when your vault locks.">
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="Auto-lock after inactivity" value={settings.autoLockMinutes} onChange={(e) => update({ autoLockMinutes: Number(e.target.value) })} hint="Clears the encryption key from memory.">
            {[1, 2, 5, 10, 15, 30, 60].map((m) => <option key={m} value={m}>{m} minute{m > 1 ? "s" : ""}</option>)}<option value={0}>Never (not recommended)</option>
          </SelectField>
          <SelectField label="Clear clipboard after copying passwords" value={settings.clipboardClearSeconds} onChange={(e) => update({ clipboardClearSeconds: Number(e.target.value) })} hint="Best effort: browsers may block clearing in the background.">
            {[10, 20, 30, 60].map((s) => <option key={s} value={s}>{s} seconds</option>)}<option value={0}>Don't clear</option>
          </SelectField>
        </div>
        <div><Button onClick={() => lock()}><KeyRound className="h-4 w-4" /> Lock now</Button></div>

        <form onSubmit={submitPw} className="space-y-4 border-t border-[var(--border)] pt-5" noValidate>
          <h3 className="font-semibold">Change master password</h3>
          <p className="text-sm text-[var(--muted)]">Your data key is re-wrapped with the new password. Existing passkeys keep working. Older backups still require the password they were created with.</p>
          <div className="grid gap-4 sm:grid-cols-3">
            <SecretField label="Current password" value={cur} onChange={setCur} autoComplete="current-password" />
            <SecretField label="New password" value={n1} onChange={setN1} autoComplete="new-password" />
            <SecretField label="Confirm new password" value={n2} onChange={setN2} autoComplete="new-password" />
          </div>
          <StrengthMeter password={n1} />
          {pwErr && <p role="alert" className="text-sm text-rose-400">{pwErr}</p>}
          <Button type="submit" variant="primary" loading={pwBusy} disabled={!cur || !n1}>Update master password</Button>
        </form>
      </Section>

      <Section title="Passkeys" icon={<Fingerprint className="h-5 w-5" />} description="Unlock the vault with Windows Hello, Touch ID, Face ID, your phone or a FIDO2 security key.">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)]/40 p-4 text-sm text-[var(--muted)]">
          <p><strong className="text-[var(--text)]">How this works:</strong> DearME has no server, so passkeys are verified locally. Each passkey uses the WebAuthn <em>PRF</em> extension to derive a secret that only your authenticator can produce after PIN/biometric verification; that secret wraps your vault key. Authenticators or browsers without PRF support can't be used, and your master password always remains the fallback.</p>
          <ul className="mt-3 grid gap-1 sm:grid-cols-2">
            <li>WebAuthn: <b className={webauthn ? "text-emerald-400" : "text-rose-400"}>{webauthn ? "available" : window.isSecureContext ? "unsupported" : "needs HTTPS"}</b></li>
            <li>Platform authenticator (e.g. Windows Hello): <b className={platform ? "text-emerald-400" : "text-amber-400"}>{platform === null ? "checking…" : platform ? "detected" : "not detected"}</b></li>
          </ul>
        </div>

        {meta && meta.passkeys.length > 0 && (
          <ul className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
            {meta.passkeys.map((p) => (
              <li key={p.id} className="flex items-center gap-3 p-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-text)]">{p.attachment === "cross-platform" ? <Usb className="h-4 w-4" /> : p.transports.includes("hybrid") ? <Smartphone className="h-4 w-4" /> : <Laptop className="h-4 w-4" />}</span>
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{p.label}</p><p className="text-xs text-[var(--muted)]">Added {fmtDate(p.createdAt)}{p.lastUsedAt ? ` · used ${timeAgo(p.lastUsedAt)}` : " · never used"}</p></div>
                <IconButton label={`Remove passkey ${p.label}`} onClick={() => setPkDel(p.id)}><Trash2 className="h-4 w-4 text-rose-400" /></IconButton>
              </li>
            ))}
          </ul>
        )}

        {webauthn ? (
          <div className="space-y-3">
            <div className="max-w-sm"><label htmlFor="pk-label" className="mb-1.5 block text-[0.8125rem] font-medium">Passkey name</label><input id="pk-label" className="input" value={pkLabel} onChange={(e) => setPkLabel(e.target.value)} placeholder="e.g. Work laptop" maxLength={40} /></div>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" loading={pkBusy === "platform"} disabled={!!pkBusy} onClick={() => register(false)}><Fingerprint className="h-4 w-4" /> Add passkey</Button>
              <Button loading={pkBusy === "external"} disabled={!!pkBusy} onClick={() => register(true)}><Usb className="h-4 w-4" /> Add security key</Button>
            </div>
            {pkErr && <p role="alert" className="text-sm text-rose-400">{pkErr}</p>}
          </div>
        ) : <p className="text-sm text-amber-400">Passkeys need a secure context (HTTPS or localhost) and a browser with WebAuthn support.</p>}
      </Section>

      <Section title="Backup & restore" icon={<Download className="h-5 w-5" />} description="Backups contain only ciphertext. They are useless without your master password.">
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={doExport}><Download className="h-4 w-4" /> Export encrypted backup</Button>
          <Button onClick={() => fileRef.current?.click()}><Upload className="h-4 w-4" /> Restore from backup</Button>
          <Button onClick={() => setPlainOpen(true)}><ShieldAlert className="h-4 w-4" /> Export unencrypted data</Button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" aria-label="Backup file" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) setPendingFile(await f.text()); }} />
        </div>
        <p className="text-sm text-[var(--muted)]">{lastBackup ? `Last encrypted backup: ${timeAgo(lastBackup)}.` : "You haven't exported a backup yet. Without a backup, clearing browser data loses everything."}</p>
      </Section>

      <Section title="Install DearME" icon={<Smartphone className="h-5 w-5" />} description="Use DearME like a native app, fully offline.">
        {installed ? <p className="text-sm text-emerald-400">DearME is installed and running as an app.</p> : canInstall ? <Button variant="primary" onClick={install}><Download className="h-4 w-4" /> Install app</Button> : (
          <p className="text-sm text-[var(--muted)]">Install isn't offered by this browser right now. In Chrome/Edge use the install icon in the address bar or ⋮ → “Install DearME”. On iOS Safari tap Share → “Add to Home Screen”. Installation requires HTTPS and a visit with the service worker active.</p>
        )}
      </Section>

      <Section title="Privacy" icon={<ShieldCheck className="h-5 w-5" />}>
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-[var(--muted)]">
          <li>All data lives in this browser's IndexedDB, encrypted with AES-256-GCM. There is no DearME server, account, analytics or tracking.</li>
          <li>Your master password and encryption key exist only in memory while unlocked. Nothing is stored in plaintext.</li>
          <li>The only network calls are to <code className="md-code">api.github.com</code>, and only when you use the GitHub page.</li>
          <li>Theme, auto-lock and dashboard layout are saved unencrypted in localStorage; they contain no personal data.</li>
          <li>If you forget the master password, your data cannot be recovered. Keep encrypted backups.</li>
        </ul>
      </Section>

      <Section title="Danger zone" icon={<Trash2 className="h-5 w-5" />} danger description="Permanently erase every credential, note, project and setting stored by DearME on this device.">
        <Button variant="danger" onClick={() => setWipeOpen(true)}><Trash2 className="h-4 w-4" /> Clear all application data</Button>
      </Section>

      <ConfirmDialog open={!!pkDel} title="Remove passkey?" confirmLabel="Remove" message="This passkey will no longer unlock the vault. You can still use your master password." onCancel={() => setPkDel(null)} onConfirm={async () => { await removePasskey(pkDel!); setPkDel(null); toast("Passkey removed."); }} />
      <ConfirmDialog open={pendingFile !== null} title="Replace all data with this backup?" confirmLabel="Restore & lock" message="This overwrites everything currently stored on this device, then locks the vault. You'll unlock with the master password the backup was made with." onCancel={() => setPendingFile(null)} onConfirm={async () => { try { await restoreBackup(pendingFile!); toast("Backup restored."); } catch (err) { toast(err instanceof Error ? err.message : "Restore failed.", "error"); } setPendingFile(null); }} />
      <ConfirmDialog open={wipeOpen} title="Erase everything?" confirmLabel="Erase all data" requireText="DELETE" message={<>This permanently deletes your vault, identity, projects, notes, tasks and all settings from this device. <strong className="text-rose-400">It cannot be undone.</strong> Export a backup first if you might need it.</>} onCancel={() => setWipeOpen(false)} onConfirm={async () => { await wipe(); }} />

      <Modal open={plainOpen} onClose={() => setPlainOpen(false)} title="Export unencrypted data" size="sm">
        <form onSubmit={plainExport} className="space-y-4" noValidate>
          <p className="text-sm text-amber-400">This file will contain your passwords and notes in plain text. Anyone who gets it can read everything.</p>
          <SecretField label="Confirm master password" value={plainPw} onChange={setPlainPw} error={plainErr} autoComplete="current-password" />
          <ModalFooter><Button onClick={() => setPlainOpen(false)}>Cancel</Button><Button type="submit" variant="danger-solid" disabled={!plainPw}>Download plaintext</Button></ModalFooter>
        </form>
      </Modal>
    </div>
  );
}
