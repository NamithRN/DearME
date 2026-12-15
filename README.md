<div align="center">

![DearME: Everything about you. One private space. An animated illustration of a personal workspace.](docs/dearme-banner.gif)

[View a still version of the banner](docs/dearme-banner.png)

**Your notes, projects, passwords, and plans — together in a space that lives in your browser.**

[Explore the features](#meet-your-space) · [Get started](#get-started) · [Protect your data](#your-data--your-responsibility) · [Deploy](#deploy-your-own)

</div>

---

## A little less scattered. A little more you.

DearME is a **local-first personal digital hub**. Think of it as a private desk for the pieces of your digital life: credentials, notes, projects, bookmarks, and to-dos. You don't need to create an account or run a backend server.

**Local-first** means your data is saved in your browser on the device you're using, rather than automatically synced to a cloud account. The GitHub feature is an exception to offline use: it contacts GitHub to fetch profile and repository information.

> [!IMPORTANT]
> Your browser storage is your copy of the data. Clearing it, changing browsers or devices, or losing your device can mean losing your data. **Export encrypted backups regularly and keep your master password safe.**

## Meet your space

| Space | What you can do |
| --- | --- |
| **Dashboard** | See an overview, security checks, recent items, productivity activity, and quick actions. |
| **My Identity** | Keep personal details, contact information, social links, and custom fields in one place. |
| **Secure Vault** | Organize credentials, generate passwords, and check for weak or reused passwords. |
| **Projects** | Track project status, technologies, links, deadlines, and notes. |
| **GitHub** | Fetch a profile and repositories from GitHub; optionally use a session-only token for private repositories. |
| **Notes & Bookmarks** | Write Markdown notes and organize useful links with tags, search, and favorites. |
| **Productivity** | Keep up with tasks, goals, reminders, events, and progress. |
| **Settings** | Adjust appearance and security, manage passkeys, and export or restore backups. |

**Handy shortcuts:** `Ctrl` / `⌘` + `K` to search · `Alt` + `1`–`9` to navigate · `Alt` + `L` to lock · `?` for help.

## Get started

These steps run DearME on your computer for development. You'll use a **terminal** (an app for running commands) and a modern browser.

### 1. Install the tools

- Install [Node.js](https://nodejs.org/) **20.19.x or 22.12.0 and newer** and npm (included with Node.js). A current LTS release is a good choice.
- Install [Git](https://git-scm.com/) to download the project.
- Check that they're available by running:

```bash
node --version
npm --version
git --version
```

### 2. Download the project

```bash
git clone https://github.com/NamithRN/DearME.git
cd DearME
```

Already downloaded the repository? Open a terminal in its folder instead.

### 3. Install dependencies and start the app

```bash
npm ci
npm run dev
```

Open the **local URL printed in the terminal** (usually `http://localhost:5173`). Keep the terminal running while you use the app; press `Ctrl+C` there to stop it.

### 4. Create your space

1. Choose a strong, memorable **master password** and confirm it. DearME has no password recovery service.
2. Add a note, task, project, or vault entry to make the space yours.
3. Open **Settings → Backup & restore → Export encrypted backup**. Store the downloaded file somewhere safe, separate from your browser.
4. When you're done, lock the vault. You can configure automatic locking in **Settings → Security**.

> [!TIP]
> To move to another browser, device, or domain, export an encrypted backup first. On the destination, choose **Restore from encrypted backup** on the setup/unlock screen, then unlock with the password used when that backup was created. Restoring replaces existing DearME data at the destination.

## Your data & your responsibility

### The short version

```text
Your master password → unlocks a data key → decrypts your records in the browser
                                                ↓
                                  encrypted records in IndexedDB
```

- **No automatic sync:** each browser and website origin has its own storage. Backups are the way to transfer data.
- **No password reset:** DearME cannot recover a forgotten master password. A previously registered compatible passkey may still unlock the vault, but changing the master password requires the current one.
- **Backups matter:** encrypted exports contain encrypted records and wrapped keys. Old backups still need the master password that was in use when they were made. Restore overwrites existing data.
- **Plaintext exports are different:** Settings also offers an unencrypted export after password confirmation. Anyone with that file can read its contents, so handle and delete it carefully.
- **Know the limits:** encryption cannot protect an unlocked vault from malware, malicious browser extensions, or a compromised device. Clipboard clearing is best-effort, not guaranteed.

<details>
<summary><strong>How encryption and passkeys work</strong></summary>

- The master password derives a key-encryption key using **PBKDF2-SHA256**, 600,000 iterations, and a random 16-byte salt. It wraps a randomly generated 256-bit data key; changing the password re-wraps that key.
- Records are encrypted with **AES-256-GCM**, a fresh random 96-bit nonce per write, and `collection:id` as authenticated data. IndexedDB stores ciphertext, record metadata, and key-wrapping information; the unlocked data key is held in memory.
- Failed password attempts are throttled in the client. This does not stop offline guessing against a stolen database, so use a strong password.
- Optional passkeys use **WebAuthn's PRF extension** to derive a secret that wraps the data key. Passkey assertions are verified locally, not by a server. Registration requires a browser, operating system, and authenticator that support PRF; your master password remains available.
- Passkeys are bound to the website's hostname. If you move to a new domain, use your master password to unlock the restored backup and register a new passkey.

</details>

### What about GitHub?

Public repositories can be fetched with a username, without a token. For private repositories, you can provide an optional personal access token; use a fine-grained, read-only token. It is held in memory for the session, not saved to browser storage or backups, and is discarded on lock, disconnect, or refresh. GitHub requests require an internet connection and are subject to GitHub's API limits.

## Commands at a glance

| Command | What it does |
| --- | --- |
| `npm ci` | Install the exact dependencies from the lockfile. |
| `npm run dev` | Start the development server. |
| `npm run build` | Build the static production site into `dist/`. |
| `npm run preview` | Serve the production build locally (usually at `http://localhost:4173`). |
| `node scripts/make-icons.mjs` | Regenerate the icons in `public/`, including `favicon.ico`. |

## Deploy your own

1. Run `npm ci`, then `node scripts/make-icons.mjs`, then `npm run build`.
2. Upload the contents of `dist/` to an HTTPS static host. No application server or database is required.
3. Open your deployed URL and create your vault. HTTPS is needed for service workers, installation, and passkeys; `localhost` also works for local development.

> [!NOTE]
> `public/sw.js` precaches `favicon.ico`, but that file is not included in this checkout. Generate the icons **before building** as shown above: otherwise a host returning 404 for the missing file can cause service-worker installation to fail, preventing offline support. Development mode does not register the service worker.

DearME is designed as an installable progressive web app (PWA). Its service worker caches the app shell for offline use once installed successfully; GitHub API requests are not cached. Installation availability depends on the browser. On supported browsers, use the install prompt; on iOS, use **Share → Add to Home Screen**.

When publishing an update, bump `VERSION` in `public/sw.js` so installed clients can detect the new cache. Browser storage is tied to the site's origin, so export a backup before changing domains. Passkeys are tied to the hostname as described above.

## Find your way around the code

```text
DearME/
├── public/          # PWA manifest, service worker, and icons
├── scripts/         # Icon generation
├── src/
│   ├── components/  # Reusable interface, navigation, and sign-in screen
│   ├── context/     # App settings, vault lifecycle, and encrypted data
│   ├── lib/         # Encryption, IndexedDB, WebAuthn, routing, and helpers
│   └── pages/       # Dashboard, vault, notes, settings, and other spaces
├── package.json     # Dependencies and commands
└── vite.config.ts   # Build configuration
```

Built with **React**, **TypeScript**, **Vite**, **Tailwind CSS**, **Lucide**, and **Recharts**, alongside browser APIs for encryption and storage.

## Troubleshooting

<details>
<summary><strong>The app won't start</strong></summary>

Check your Node.js version, run `npm ci` in the project folder, then run `npm run dev`. Open the URL printed by Vite. If a port is already in use, Vite may select another one.

</details>

<details>
<summary><strong>My data isn't showing up</strong></summary>

Check that you're using the same browser, browser profile, device, and website origin as before. Data does not sync automatically. If you changed any of these, restore an encrypted backup. Clearing browser data can permanently remove the local copy.

</details>

<details>
<summary><strong>My passkey or offline installation isn't working</strong></summary>

Use HTTPS or localhost. Passkeys additionally require WebAuthn PRF support from your browser, operating system, and authenticator. For offline installation, build and deploy with all precached files present, including the generated `favicon.ico` (see [Deploy your own](#deploy-your-own)). Use your master password if passkey unlock is unavailable.

</details>

---

<div align="center">

Made by **Namith R.N.** · [Portfolio](https://namithrn.vercel.app) · [GitHub](https://github.com/NamithRN)

*Everything about you. One private space.*

</div>

## License

© Namith R.N. No license file is currently included in this repository; see the in-app About page for third-party acknowledgements.
