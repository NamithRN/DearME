# DearME — Everything about you. One private space.

DearME is a local-first personal hub: an encrypted vault, identity card, projects, GitHub repositories, Markdown notes, bookmarks and a productivity suite, all stored **only on your device**.

Created by **Namith R.N.** · [Portfolio](https://namithrn.vercel.app) · [GitHub](https://github.com/NamithRN)

## Features

| Module | What it does |
| --- | --- |
| Dashboard | Greeting, overview numbers, security status (real checks), recently accessed items, 7-day productivity chart, quick actions, show/hide widgets |
| My Identity | Name, date of birth, location, bio, emails, phones, social links, custom fields (validated) |
| Secure Vault | Credentials with search, categories, favorites, strength meter, reuse detection, password generator (CSPRNG), reveal with auto-hide, copy with automatic clipboard clearing |
| Projects | Status, tech tags, repo/deploy URLs, deadlines, notes |
| GitHub | Live data from the GitHub REST API (profile, repos, languages, stars, forks, last push). No fake statistics |
| Notes & Bookmarks | Markdown notes (safe renderer), tags, categories, pinned and favorites, searchable bookmarks |
| Productivity | Tasks, daily goals, reminders, events, progress tracking |
| Settings | Theme (light/dark/system), auto-lock, clipboard clearing, master password change, passkeys, encrypted backup/restore, unencrypted export, install, privacy, clear all data |
| About | Credits, version, changelog, open-source acknowledgements |

Keyboard shortcuts: `Ctrl/⌘+K` global search · `Alt+1…9` jump to module · `Alt+L` lock · `?` help.

## Setup

```bash
npm install
npm run dev        # development
npm run build      # production build -> dist/ (single index.html + static assets)
npm run preview    # serve the production build at http://localhost:4173
```

Regenerate brand assets (logo → favicon.svg/ico, apple-touch-icon, 192/512 and maskable icons):

```bash
node scripts/make-icons.mjs
```

## Deployment

`dist/` is a fully static site. Deploy it to any HTTPS static host (Vercel, Netlify, GitHub Pages, Cloudflare Pages…). **HTTPS is required** for the service worker, installation and WebAuthn (`localhost` also works for development).

Important notes:

- Passkeys are bound to the hostname (`rpId`). Changing the domain means previously registered passkeys will not work (your master password still does).
- IndexedDB data is per-origin. Moving to a new domain requires exporting an encrypted backup and restoring it there.
- When you release a new build, bump `VERSION` in `public/sw.js`. Installed apps then show an **“Update now”** banner. (Page loads are network-first, so online users always receive the latest shell.)

## PWA

- `public/manifest.webmanifest` — name/short name **DearME**, standalone display, theme/background colors, 192, 512 and maskable icons, app shortcuts.
- `public/sw.js` — hand-written service worker: precaches the app shell, network-first navigations with offline fallback, stale-while-revalidate for same-origin assets, never caches cross-origin (GitHub API) traffic, supports `SKIP_WAITING` update flow.
- Install prompt: captured from `beforeinstallprompt` and offered in the top bar / Settings only when the browser actually supports it. Other browsers get manual instructions (iOS: Share → Add to Home Screen).

## Security model

**Encryption**

- Master password → **PBKDF2-SHA256, 600,000 iterations, random 16-byte salt** → key-encryption key (KEK).
- A random 256-bit **data key (DEK)** is generated at setup and wrapped (AES-256-GCM) by the KEK. Changing your master password only re-wraps the DEK.
- Every record is encrypted with **AES-256-GCM**, a fresh random 96-bit nonce per write, and the record's `collection:id` as authenticated data (records can't be swapped between slots).
- IndexedDB holds only ciphertext, nonces, KDF parameters and wrapped keys. Tested: no plaintext credentials appear in IndexedDB or localStorage.
- The master password and DEK exist only in memory while unlocked. **Auto-lock** after inactivity drops the key from memory.
- Failed unlock attempts are throttled client-side (this slows casual guessing; it cannot stop offline attacks on a stolen database — a strong master password is what protects you).

**Passkeys (WebAuthn) — what is and isn't claimed**

DearME has no server, so there is no remote relying party. Instead:

- Challenges are generated locally with `crypto.getRandomValues`; assertions are verified locally (type, challenge, origin, `rpIdHash`, user-presence and **user-verification** flags, and the signature against the stored public key — ES256 / RS256).
- The real protection comes from the **WebAuthn PRF extension**: the authenticator derives a secret after PIN/biometric verification, and that secret wraps the DEK. Without the authenticator the passkey copy of the DEK cannot be opened.
- Windows Hello, Touch ID, phones and FIDO2 security keys work **only if the browser/OS/authenticator support PRF**. If not, registration is refused with a clear message; no fake dialogs are shown. Your master password always remains available.
- This is local verification, not server-side verification; it should not be described as equivalent to a hosted WebAuthn deployment.

**GitHub**

- Public repositories need no token. Only your username is stored (encrypted).
- An optional personal access token (for private repositories) is kept **in memory only**: never written to IndexedDB, localStorage or backups, and discarded on lock, disconnect or refresh. Use a fine-grained, read-only token.

**Web hygiene**

- Strict `Content-Security-Policy` (only `self` and `api.github.com`/GitHub avatars), `no-referrer`.
- Markdown is rendered through React elements without raw HTML; links are restricted to `http(s)`/`mailto`, with `rel="noopener noreferrer nofollow"`. All user URLs are validated.
- Clipboard auto-clear is best-effort (browsers may refuse background clipboard writes).

**Backups**

- *Export encrypted backup* downloads ciphertext plus wrapped keys. Restore replaces local data and requires the master password in effect when the backup was made.
- *Export unencrypted data* is gated by re-entering your master password and clearly warns you.
- If you forget the master password there is **no recovery**.

**Limits**: DearME cannot protect against malware, malicious browser extensions or a compromised device while the vault is unlocked.

## Project structure

```
public/            manifest, service worker, icons
scripts/           brand asset generator
src/lib/           crypto, IndexedDB, WebAuthn, Markdown, utils
src/context/       App (settings, toasts, PWA), Auth (vault lifecycle), Data (encrypted collections)
src/components/    UI kit, shell/navigation/search, auth screen
src/pages/         One file per module
```

## License

© Namith R.N. Built with React, Vite, Tailwind CSS, Lucide and Recharts (see the in-app About page).
