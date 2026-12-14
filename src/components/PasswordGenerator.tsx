import { useEffect, useState } from "react";
import { Copy, RefreshCw } from "lucide-react";
import { Button, IconButton, StrengthMeter } from "./ui";
import { copyToClipboard, generatePassword, type GenOptions } from "@/lib/utils";
import { useApp } from "@/context/AppContext";

export function PasswordGenerator({ onUse }: { onUse?: (pw: string) => void }) {
  const { settings, toast } = useApp();
  const [opts, setOpts] = useState<GenOptions>({ length: 20, lower: true, upper: true, digits: true, symbols: true, avoidAmbiguous: false });
  const [pw, setPw] = useState("");

  useEffect(() => { setPw(generatePassword(opts)); }, [opts]);

  const toggle = (k: "lower" | "upper" | "digits" | "symbols" | "avoidAmbiguous") => {
    const next = { ...opts, [k]: !opts[k] };
    if (k !== "avoidAmbiguous" && !next.lower && !next.upper && !next.digits && !next.symbols) return; // keep at least one set
    setOpts(next);
  };

  const rows: { k: "lower" | "upper" | "digits" | "symbols" | "avoidAmbiguous"; label: string }[] = [
    { k: "lower", label: "a–z" }, { k: "upper", label: "A–Z" }, { k: "digits", label: "0–9" }, { k: "symbols", label: "!@#" }, { k: "avoidAmbiguous", label: "No look-alikes" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)]/40 p-2 pl-3.5">
        <output aria-label="Generated password" className="min-w-0 flex-1 break-all font-mono text-[0.95rem] leading-snug">{pw}</output>
        <IconButton label="Generate new password" onClick={() => setPw(generatePassword(opts))}><RefreshCw className="h-4 w-4" /></IconButton>
        <IconButton label="Copy generated password" onClick={async () => toast((await copyToClipboard(pw, settings.clipboardClearSeconds)) ? `Copied. Clipboard clears in ${settings.clipboardClearSeconds}s.` : "Copy failed.", "info")}><Copy className="h-4 w-4" /></IconButton>
      </div>
      <StrengthMeter password={pw} />
      <div>
        <label htmlFor="gen-len" className="mb-1.5 flex justify-between text-[0.8125rem] font-medium">Length <span className="font-mono text-[var(--accent-text)]">{opts.length}</span></label>
        <input id="gen-len" type="range" min={8} max={64} value={opts.length} onChange={(e) => setOpts({ ...opts, length: Number(e.target.value) })} className="w-full accent-violet-500" />
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Character sets">
        {rows.map((r) => (
          <button key={r.k} type="button" aria-pressed={opts[r.k]} onClick={() => toggle(r.k)} className={`min-h-9 rounded-lg border px-3 text-sm transition ${opts[r.k] ? "border-transparent bg-[var(--accent-soft)] text-[var(--accent-text)]" : "border-[var(--border-strong)] text-[var(--muted)]"}`}>
            {r.label}
          </button>
        ))}
      </div>
      {onUse && <Button variant="primary" className="w-full" onClick={() => onUse(pw)}>Use this password</Button>}
    </div>
  );
}
