export const APP_VERSION = "1.0.0";
export const DEVELOPER = { name: "Namith R.N.", portfolio: "https://namithrn.vercel.app", github: "https://github.com/NamithRN" };
export const TAGLINE = "Everything about you. One private space.";

export const CHANGELOG: { version: string; date: string; notes: string[] }[] = [
  {
    version: "1.0.0",
    date: "2026-01",
    notes: [
      "Initial release of DearME.",
      "AES-256-GCM encrypted local storage with PBKDF2-SHA256 (600,000 iterations) key derivation.",
      "Passkey unlock using WebAuthn with the PRF extension (Windows Hello, Touch ID, security keys where supported).",
      "Identity, Secure Vault, Projects, GitHub, Notes & Bookmarks and Productivity modules.",
      "Encrypted backup export and restore, automatic inactivity lock, clipboard auto-clear.",
      "Installable PWA with offline application shell.",
    ],
  },
];

export const ACKNOWLEDGEMENTS = [
  { name: "React", url: "https://react.dev", license: "MIT" },
  { name: "Vite", url: "https://vite.dev", license: "MIT" },
  { name: "Tailwind CSS", url: "https://tailwindcss.com", license: "MIT" },
  { name: "Lucide", url: "https://lucide.dev", license: "ISC" },
  { name: "Recharts", url: "https://recharts.org", license: "MIT" },
  { name: "sharp (icon generation)", url: "https://sharp.pixelplumbing.com", license: "Apache-2.0" },
  { name: "Web Crypto, IndexedDB & WebAuthn", url: "https://developer.mozilla.org", license: "Web platform" },
];

export const LAST_BACKUP_KEY = "dearme.lastBackupAt";
