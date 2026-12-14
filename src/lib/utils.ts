import { randomBytes } from "./crypto";

export function uid(): string {
  return crypto.randomUUID();
}

export function randomInt(max: number): number {
  // Rejection sampling to avoid modulo bias.
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf);
  while (buf[0] >= limit);
  return buf[0] % max;
}

export interface GenOptions {
  length: number;
  lower: boolean;
  upper: boolean;
  digits: boolean;
  symbols: boolean;
  avoidAmbiguous: boolean;
}

export function generatePassword(o: GenOptions): string {
  const amb = /[Il1O0o]/g;
  const sets: string[] = [];
  if (o.lower) sets.push("abcdefghijklmnopqrstuvwxyz");
  if (o.upper) sets.push("ABCDEFGHIJKLMNOPQRSTUVWXYZ");
  if (o.digits) sets.push("0123456789");
  if (o.symbols) sets.push("!@#$%^&*()-_=+[]{};:,.?");
  const pools = sets.map((s) => (o.avoidAmbiguous ? s.replace(amb, "") : s));
  if (!pools.length) return "";
  const all = pools.join("");
  const out: string[] = pools.map((p) => p[randomInt(p.length)]); // guarantee one of each selected class
  while (out.length < o.length) out.push(all[randomInt(all.length)]);
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out.slice(0, o.length).join("");
}

const COMMON = ["password", "123456", "qwerty", "letmein", "welcome", "admin", "iloveyou", "monkey", "dragon", "abc123", "football", "login", "princess", "111111"];

export interface Strength {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  bits: number;
  hint: string;
}

export function passwordStrength(pw: string): Strength {
  if (!pw) return { score: 0, label: "Empty", bits: 0, hint: "Enter a password." };
  let pool = 0;
  if (/[a-z]/.test(pw)) pool += 26;
  if (/[A-Z]/.test(pw)) pool += 26;
  if (/\d/.test(pw)) pool += 10;
  if (/[^A-Za-z0-9]/.test(pw)) pool += 32;
  const unique = new Set(pw).size;
  let bits = pw.length * Math.log2(Math.max(pool, 2));
  bits *= Math.min(1, unique / Math.max(pw.length * 0.6, 1)); // repeated characters
  if (/(.)\1{2,}/.test(pw)) bits -= 8;
  if (/(0123|1234|2345|3456|4567|5678|6789|abcd|bcde|cdef|qwer|asdf|zxcv)/i.test(pw)) bits -= 12;
  const lower = pw.toLowerCase();
  if (COMMON.some((c) => lower.includes(c))) bits = Math.min(bits, 24);
  bits = Math.max(0, Math.round(bits));
  const score = (bits < 28 ? 0 : bits < 45 ? 1 : bits < 65 ? 2 : bits < 90 ? 3 : 4) as Strength["score"];
  const labels = ["Very weak", "Weak", "Fair", "Strong", "Excellent"];
  const hint = pw.length < 12 ? "Use at least 12 characters." : !/[^A-Za-z0-9]/.test(pw) ? "Add symbols to strengthen it." : score < 3 ? "Avoid patterns and repeated characters." : "Looks solid.";
  return { score, label: labels[score], bits, hint };
}

let clipTimer: number | undefined;
export async function copyToClipboard(text: string, clearAfterSec = 20): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    return false;
  }
  if (clearAfterSec > 0) {
    window.clearTimeout(clipTimer);
    clipTimer = window.setTimeout(() => {
      navigator.clipboard.writeText("").catch(() => undefined);
    }, clearAfterSec * 1000);
  }
  return true;
}

/** Only allow http(s) URLs to be rendered as links (blocks javascript:, data:, etc.). */
export function safeUrl(input: string): string | null {
  try {
    const u = new URL(input.trim());
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

export function normalizeUrl(input: string): string {
  const t = input.trim();
  if (!t) return "";
  return /^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`;
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function timeAgo(ts: number | string): string {
  const t = typeof ts === "string" ? new Date(ts).getTime() : ts;
  const s = Math.round((Date.now() - t) / 1000);
  const abs = Math.abs(s);
  const fmt = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  if (abs < 60) return fmt.format(-s, "second");
  if (abs < 3600) return fmt.format(-Math.round(s / 60), "minute");
  if (abs < 86400) return fmt.format(-Math.round(s / 3600), "hour");
  if (abs < 86400 * 30) return fmt.format(-Math.round(s / 86400), "day");
  if (abs < 86400 * 365) return fmt.format(-Math.round(s / (86400 * 30)), "month");
  return fmt.format(-Math.round(s / (86400 * 365)), "year");
}

export function fmtDate(d: string | number, withTime = false): string {
  const date = typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(d + "T00:00") : new Date(d);
  if (isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, withTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" });
}

export function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function dayStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function downloadFile(name: string, content: string, type = "application/json") {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseTags(s: string): string[] {
  return Array.from(new Set(s.split(",").map((t) => t.trim().replace(/\s+/g, " ")).filter(Boolean))).slice(0, 20);
}

export function greeting(): string {
  const h = new Date().getHours();
  return h < 5 ? "Still up" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export { randomBytes };
