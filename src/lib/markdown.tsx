/**
 * Tiny, XSS-safe Markdown renderer. It builds React elements directly (never uses dangerouslySetInnerHTML)
 * and only allows http(s)/mailto links. Supports headings, bold/italic, inline code, code blocks, lists,
 * task lists, blockquotes, links, rules and paragraphs.
 */
import type { ReactNode } from "react";
import { safeUrl } from "./utils";

function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*\s][^*]*\*)|(\[[^\]]+\]\([^)\s]+\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    const key = `${keyBase}-${i++}`;
    if (m[1]) out.push(<code key={key} className="md-code">{tok.slice(1, -1)}</code>);
    else if (m[2]) out.push(<strong key={key}>{inline(tok.slice(2, -2), key)}</strong>);
    else if (m[3]) out.push(<em key={key}>{inline(tok.slice(1, -1), key)}</em>);
    else {
      const lm = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(tok)!;
      const href = lm[2].startsWith("mailto:") ? lm[2] : safeUrl(lm[2]);
      out.push(
        href ? (
          <a key={key} href={href} target="_blank" rel="noopener noreferrer nofollow" className="md-link">
            {lm[1]}
          </a>
        ) : (
          lm[1]
        )
      );
    }
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ source }: { source: string }) {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let k = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (/^```/.test(line)) {
      const buf: string[] = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      blocks.push(<pre key={k++} className="md-pre"><code>{buf.join("\n")}</code></pre>);
      continue;
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) {
      const level = h[1].length;
      const cls = ["md-h1", "md-h2", "md-h3", "md-h4"][level - 1];
      blocks.push(<div key={k++} role="heading" aria-level={level} className={cls}>{inline(h[2], `h${k}`)}</div>);
      i++;
      continue;
    }
    if (/^\s*([-*_])\1\1+\s*$/.test(line)) {
      blocks.push(<hr key={k++} className="md-hr" />);
      i++;
      continue;
    }
    if (/^>\s?/.test(line)) {
      const buf: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ""));
      blocks.push(<blockquote key={k++} className="md-quote">{inline(buf.join(" "), `q${k}`)}</blockquote>);
      continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const items: ReactNode[] = [];
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) {
        const raw = lines[i++].replace(/^\s*([-*]|\d+\.)\s+/, "");
        const task = /^\[( |x|X)\]\s+(.*)$/.exec(raw);
        items.push(
          <li key={items.length} className={task ? "list-none -ml-5" : ""}>
            {task ? (
              <span className="inline-flex items-center gap-2">
                <input type="checkbox" checked={task[1] !== " "} readOnly aria-label={task[2]} className="accent-violet-500" />
                <span className={task[1] !== " " ? "line-through opacity-60" : ""}>{inline(task[2], `t${k}-${items.length}`)}</span>
              </span>
            ) : (
              inline(raw, `l${k}-${items.length}`)
            )}
          </li>
        );
      }
      blocks.push(ordered ? <ol key={k++} className="md-list list-decimal">{items}</ol> : <ul key={k++} className="md-list list-disc">{items}</ul>);
      continue;
    }
    if (!line.trim()) {
      i++;
      continue;
    }
    const buf: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|```|>\s?|\s*([-*]|\d+\.)\s+)/.test(lines[i])) buf.push(lines[i++]);
    blocks.push(<p key={k++} className="md-p">{inline(buf.join(" "), `p${k}`)}</p>);
  }
  return <div className="md">{blocks}</div>;
}
