import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { AlertCircle, ExternalLink, GitFork, Lock, RefreshCw, Star, Unplug } from "lucide-react";
import { useCollection } from "@/context/DataContext";
import { useApp } from "@/context/AppContext";
import { Button, EmptyState, PageHeader, SearchInput, SecretField, Spinner, TextField } from "@/components/ui";
import { GithubMark } from "@/components/Logo";
import { timeAgo } from "@/lib/utils";

interface Repo {
  id: number; name: string; full_name: string; html_url: string; description: string | null; language: string | null;
  stargazers_count: number; forks_count: number; pushed_at: string; updated_at: string; private: boolean; fork: boolean; archived: boolean;
}
interface Profile { login: string; name: string | null; avatar_url: string; html_url: string; bio: string | null; public_repos: number; followers: number; following: number }

const API = "https://api.github.com";
const USER_RE = /^[a-zA-Z\d](?:[a-zA-Z\d]|-(?=[a-zA-Z\d])){0,38}$/;

async function gh<T>(path: string, token: string | null, signal: AbortSignal): Promise<{ data: T; next: boolean }> {
  const res = await fetch(`${API}${path}`, {
    signal,
    headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  if (!res.ok) {
    if (res.status === 404) throw new Error("GitHub user not found.");
    if (res.status === 401) throw new Error("GitHub rejected the access token. Check it and try again.");
    if (res.status === 403 || res.status === 429) {
      const reset = Number(res.headers.get("x-ratelimit-reset"));
      throw new Error(res.headers.get("x-ratelimit-remaining") === "0" && reset ? `GitHub rate limit reached. Resets ${timeAgo(reset * 1000).replace("ago", "")}`.replace("in in", "in") : "GitHub denied the request (403).");
    }
    throw new Error(`GitHub returned an error (${res.status}).`);
  }
  return { data: (await res.json()) as T, next: /rel="next"/.test(res.headers.get("link") ?? "") };
}

export default function GitHub() {
  const { items, save } = useCollection("prefs");
  const { toast, online } = useApp();
  const prefs = items.find((p) => p.id === "github");
  const username = prefs?.githubUsername ?? "";

  const [input, setInput] = useState(username);
  const [token, setToken] = useState(""); // memory only — never persisted
  const [useToken, setUseToken] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [repos, setRepos] = useState<Repo[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [fetchedAt, setFetchedAt] = useState<number | null>(null);
  const [q, setQ] = useState("");
  const [lang, setLang] = useState("All");
  const [sort, setSort] = useState<"pushed" | "stars" | "name">("pushed");
  const abort = useRef<AbortController | null>(null);

  const load = useCallback(async (user: string, tok: string | null) => {
    abort.current?.abort();
    const ac = new AbortController();
    abort.current = ac;
    setLoading(true);
    setError("");
    try {
      const prof = tok ? await gh<Profile>("/user", tok, ac.signal) : await gh<Profile>(`/users/${user}`, null, ac.signal);
      const all: Repo[] = [];
      for (let page = 1; page <= 5; page++) {
        const path = tok ? `/user/repos?per_page=100&sort=pushed&affiliation=owner,collaborator,organization_member&page=${page}` : `/users/${user}/repos?per_page=100&sort=pushed&page=${page}`;
        const { data, next } = await gh<Repo[]>(path, tok, ac.signal);
        all.push(...data);
        if (!next) break;
      }
      setProfile(prof.data);
      setRepos(all);
      setFetchedAt(Date.now());
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      setError(e instanceof TypeError ? "Could not reach GitHub. Check your internet connection." : (e as Error).message);
    } finally {
      if (abort.current === ac) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (username && online) load(username, useToken && token.trim() ? token.trim() : null);
    return () => abort.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username]);

  async function connect(e: FormEvent) {
    e.preventDefault();
    const u = input.trim().replace(/^@/, "");
    if (!USER_RE.test(u)) return setError("Enter a valid GitHub username.");
    if (useToken && !token.trim()) return setError("Paste a token or turn off “include private repositories”.");
    await save({ id: "github", githubUsername: u });
    if (u === username) load(u, useToken ? token.trim() : null);
    toast("GitHub account linked.");
  }

  async function disconnect() {
    abort.current?.abort();
    await save({ id: "github", githubUsername: "" });
    setToken(""); setUseToken(false); setProfile(null); setRepos([]); setInput(""); setFetchedAt(null); setError("");
    toast("GitHub disconnected. Token discarded.", "info");
  }

  const languages = useMemo(() => ["All", ...Array.from(new Set(repos.map((r) => r.language).filter(Boolean) as string[])).sort()], [repos]);
  const totals = useMemo(() => ({ stars: repos.reduce((a, r) => a + r.stargazers_count, 0), forks: repos.reduce((a, r) => a + r.forks_count, 0), priv: repos.filter((r) => r.private).length }), [repos]);
  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return repos
      .filter((r) => (lang === "All" || r.language === lang) && (!n || r.name.toLowerCase().includes(n) || (r.description ?? "").toLowerCase().includes(n)))
      .sort((a, b) => (sort === "stars" ? b.stargazers_count - a.stargazers_count : sort === "name" ? a.name.localeCompare(b.name) : +new Date(b.pushed_at) - +new Date(a.pushed_at)));
  }, [repos, q, lang, sort]);

  const connected = !!username;

  return (
    <div>
      <PageHeader title="GitHub" description="Live data from the GitHub REST API. Nothing here is cached or mocked." icon={<GithubMark className="h-5 w-5" />}
        actions={connected && <><Button onClick={() => load(username, useToken && token ? token : null)} loading={loading} disabled={!online}><RefreshCw className="h-4 w-4" /> Refresh</Button><Button variant="danger" onClick={disconnect}><Unplug className="h-4 w-4" /> Disconnect</Button></>} />

      {!connected ? (
        <div className="grid gap-4 lg:grid-cols-5">
          <form onSubmit={connect} className="card space-y-4 p-6 lg:col-span-3" noValidate>
            <h2 className="text-lg font-semibold">Connect your GitHub account</h2>
            <TextField label="GitHub username" value={input} onChange={(e) => setInput(e.target.value)} placeholder="octocat" autoComplete="off" error={error} />
            <label className="flex items-start gap-2.5 text-sm">
              <input type="checkbox" checked={useToken} onChange={(e) => setUseToken(e.target.checked)} className="mt-0.5 h-4 w-4 accent-violet-500" />
              <span>Include private repositories <span className="text-[var(--muted)]">(optional, uses a personal access token)</span></span>
            </label>
            {useToken && <SecretField label="Personal access token" value={token} onChange={setToken} autoComplete="off" hint="Fine-grained, read-only “Metadata” + “Contents: read” is enough." />}
            <Button type="submit" variant="primary" disabled={!online}><GithubMark className="h-4 w-4" /> Connect</Button>
            {!online && <p className="text-xs text-amber-400">You are offline. GitHub needs an internet connection.</p>}
          </form>
          <aside className="card space-y-3 p-6 text-sm text-[var(--muted)] lg:col-span-2">
            <h3 className="flex items-center gap-2 font-semibold text-[var(--text)]"><Lock className="h-4 w-4 text-[var(--accent-text)]" /> How your token is handled</h3>
            <p>Only your <strong className="text-[var(--text)]">username</strong> is saved (encrypted). Public repositories need no token at all.</p>
            <p>If you provide a token it is held <strong className="text-[var(--text)]">in memory only</strong>: never written to IndexedDB, localStorage or backups, and discarded when you lock, disconnect or refresh.</p>
            <p>Requests go straight from your browser to <code className="md-code">api.github.com</code>. DearME has no server in between.</p>
          </aside>
        </div>
      ) : (
        <>
          {error && <div role="alert" className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</div>}
          {!profile && loading && <Spinner label="Fetching repositories" />}
          {!profile && !loading && !error && !online && <EmptyState icon={<GithubMark className="h-6 w-6" />} title="You're offline" description="Connect to the internet to load repositories from GitHub." />}
          {!profile && !loading && error && <div className="mb-4"><details className="card p-4 text-sm"><summary className="cursor-pointer font-medium">Use a different token or username</summary><form onSubmit={connect} className="mt-3 space-y-3"><TextField label="GitHub username" value={input} onChange={(e) => setInput(e.target.value)} /><Button type="submit">Retry</Button></form></details></div>}

          {profile && (
            <>
              <section className="card mb-5 flex flex-col gap-5 p-5 sm:flex-row sm:items-center">
                <img src={profile.avatar_url} alt="" width={72} height={72} referrerPolicy="no-referrer" className="h-[72px] w-[72px] rounded-2xl border border-[var(--border-strong)]" />
                <div className="min-w-0 flex-1">
                  <a href={profile.html_url} target="_blank" rel="noopener noreferrer" className="display inline-flex items-center gap-1.5 text-xl font-semibold hover:text-[var(--accent-text)]">{profile.name || profile.login} <ExternalLink className="h-4 w-4" /></a>
                  <p className="text-sm text-[var(--muted)]">@{profile.login}{profile.bio ? ` · ${profile.bio}` : ""}</p>
                  {fetchedAt && <p className="mt-1 text-xs text-[var(--muted)]">Fetched {timeAgo(fetchedAt)}</p>}
                </div>
                <dl className="grid grid-cols-4 gap-4 text-center sm:gap-6">
                  {[["Repos", repos.length], ["Stars", totals.stars], ["Forks", totals.forks], ["Followers", profile.followers]].map(([l, v]) => (
                    <div key={l as string}><dd className="display text-2xl font-semibold">{(v as number).toLocaleString()}</dd><dt className="eyebrow">{l}</dt></div>
                  ))}
                </dl>
              </section>

              {!useToken && <TokenPrompt token={token} setToken={setToken} onLoad={() => { setUseToken(true); load(username, token.trim()); }} />}

              <div className="mb-4 flex flex-col gap-3 sm:flex-row">
                <SearchInput value={q} onChange={setQ} placeholder="Filter repositories…" label="Filter repositories" className="flex-1" />
                <select aria-label="Filter by language" className="input sm:w-44" value={lang} onChange={(e) => setLang(e.target.value)}>{languages.map((l) => <option key={l}>{l}</option>)}</select>
                <select aria-label="Sort repositories" className="input sm:w-44" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
                  <option value="pushed">Recently updated</option><option value="stars">Most stars</option><option value="name">Name</option>
                </select>
              </div>

              {repos.length === 0 ? <EmptyState icon={<GithubMark className="h-6 w-6" />} title="No repositories" description="This account has no public repositories yet." /> : list.length === 0 ? <EmptyState icon={<GithubMark className="h-6 w-6" />} title="No matches" description="No repositories match your filters." /> : (
                <ul className="grid gap-3 md:grid-cols-2">
                  {list.map((r) => (
                    <li key={r.id} className="card card-hover flex flex-col gap-2.5 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <a href={r.html_url} target="_blank" rel="noopener noreferrer" className="inline-flex min-w-0 items-center gap-1.5 font-semibold hover:text-[var(--accent-text)]"><span className="truncate">{r.name}</span><ExternalLink className="h-3.5 w-3.5 shrink-0" /></a>
                        <div className="flex shrink-0 gap-1">
                          {r.private && <span className="badge"><Lock className="h-3 w-3" />Private</span>}
                          {r.fork && <span className="badge">Fork</span>}
                          {r.archived && <span className="badge">Archived</span>}
                        </div>
                      </div>
                      <p className="line-clamp-2 min-h-[2.5rem] text-sm text-[var(--muted)]">{r.description || "No description provided."}</p>
                      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
                        {r.language && <span className="badge badge-accent">{r.language}</span>}
                        <span className="inline-flex items-center gap-1" title="Stars"><Star className="h-3.5 w-3.5" />{r.stargazers_count.toLocaleString()}</span>
                        <span className="inline-flex items-center gap-1" title="Forks"><GitFork className="h-3.5 w-3.5" />{r.forks_count.toLocaleString()}</span>
                        <span className="ml-auto">Updated {timeAgo(r.pushed_at || r.updated_at)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {totals.priv > 0 && <p className="mt-4 text-xs text-[var(--muted)]">{totals.priv} private repositories are only visible to you. The token is held in memory and is discarded when you lock the vault.</p>}
            </>
          )}
        </>
      )}
    </div>
  );
}

function TokenPrompt({ token, setToken, onLoad }: { token: string; setToken: (t: string) => void; onLoad: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mb-5">
      {!open ? (
        <button onClick={() => setOpen(true)} className="text-sm text-[var(--accent-text)] underline-offset-4 hover:underline">Show private repositories too (session-only token)…</button>
      ) : (
        <div className="card max-w-xl space-y-3 p-4">
          <SecretField label="Personal access token (memory only)" value={token} onChange={setToken} hint="Never stored. Discarded on lock, disconnect or refresh." />
          <Button variant="primary" size="sm" disabled={!token.trim()} onClick={onLoad}>Load with token</Button>
        </div>
      )}
    </div>
  );
}
