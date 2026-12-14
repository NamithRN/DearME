import { useEffect, useRef, useState, type FormEvent } from "react";
import { Fingerprint, Lock, ShieldCheck, TriangleAlert, Upload } from "lucide-react";
import { Logo } from "./Logo";
import { Button, SecretField, StrengthMeter } from "./ui";
import { useAuth } from "@/context/AuthContext";
import { useApp } from "@/context/AppContext";
import { passwordStrength } from "@/lib/utils";
import { webAuthnSupported } from "@/lib/webauthn";
import { TAGLINE } from "@/lib/meta";

export function AuthScreen() {
  const { status, setup, unlock, unlockWithPasskey, meta, restoreBackup, lockReason } = useAuth();
  const { toast } = useApp();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [ack, setAck] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const isSetup = status === "setup";
  const hasPasskey = !!meta?.passkeys.length && webAuthnSupported();

  useEffect(() => { setPw(""); setPw2(""); setError(""); }, [status]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (isSetup) {
      if (pw.length < 10) return setError("Use at least 10 characters.");
      if (passwordStrength(pw).score < 2) return setError("That password is too easy to guess. Try a longer passphrase.");
      if (pw !== pw2) return setError("Passwords do not match.");
      if (!ack) return setError("Please confirm you understand there is no password recovery.");
    } else if (!pw) return setError("Enter your master password.");
    setBusy(true);
    try {
      if (isSetup) await setup(pw);
      else await unlock(pw);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setBusy(false);
    }
  }

  async function passkey() {
    setError("");
    setBusy(true);
    try {
      await unlockWithPasskey();
    } catch (err) {
      setError(err instanceof Error ? (err.name === "NotAllowedError" ? "Passkey request was cancelled or timed out." : err.message) : "Passkey unlock failed.");
      setBusy(false);
    }
  }

  async function onFile(f?: File) {
    if (!f) return;
    if (f.size > 100 * 1024 * 1024) return setError("Backup file is too large.");
    try {
      await restoreBackup(await f.text());
      toast("Backup restored. Unlock with its master password.", "success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Restore failed.");
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="page-in w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo size={72} className="mb-5 drop-shadow-[0_12px_32px_rgba(139,92,246,0.35)]" />
          <h1 className="display text-4xl font-semibold">DearME</h1>
          <p className="mt-1.5 text-sm text-[var(--muted)]">{TAGLINE}</p>
        </div>

        <form onSubmit={submit} className="card space-y-4 p-6 sm:p-7" noValidate>
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              {isSetup ? <ShieldCheck className="h-5 w-5 text-[var(--accent-text)]" /> : <Lock className="h-5 w-5 text-[var(--accent-text)]" />}
              {isSetup ? "Create your private space" : "Unlock your vault"}
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {isSetup ? "Your master password encrypts everything on this device. It never leaves it." : "Enter your master password to decrypt your data."}
            </p>
          </div>

          {!isSetup && lockReason && <p className="rounded-xl bg-[var(--accent-soft)] px-3 py-2 text-sm text-[var(--accent-text)]" role="status">{lockReason}</p>}

          <SecretField label="Master password" value={pw} onChange={setPw} autoComplete={isSetup ? "new-password" : "current-password"} />
          {isSetup && (
            <>
              <StrengthMeter password={pw} />
              <SecretField label="Confirm master password" value={pw2} onChange={setPw2} autoComplete="new-password" />
              <label className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
                <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="mt-0.5 h-4 w-4 accent-violet-500" />
                <span><TriangleAlert className="mr-1 inline h-4 w-4 text-amber-400" />I understand DearME cannot recover a forgotten master password. I should keep an encrypted backup.</span>
              </label>
            </>
          )}

          {error && <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-400">{error}</p>}

          <Button type="submit" variant="primary" className="w-full" loading={busy}>
            {isSetup ? "Create vault" : "Unlock"}
          </Button>

          {!isSetup && hasPasskey && (
            <Button className="w-full" onClick={passkey} disabled={busy}>
              <Fingerprint className="h-4 w-4" /> Unlock with passkey
            </Button>
          )}
        </form>

        <div className="mt-5 flex flex-col items-center gap-3 text-center text-xs text-[var(--muted)]">
          <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" aria-label="Restore backup file" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
          <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 hover:text-[var(--text)]">
            <Upload className="h-3.5 w-3.5" /> Restore from encrypted backup
          </button>
          <p>AES-256-GCM · PBKDF2 600k · Local-first, no account, no server.</p>
        </div>
      </div>
    </main>
  );
}
