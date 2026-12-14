import { useEffect, useState } from "react";

export type RouteId = "dashboard" | "identity" | "vault" | "projects" | "github" | "notes" | "productivity" | "settings" | "about";
export const ROUTE_IDS: RouteId[] = ["dashboard", "identity", "vault", "projects", "github", "notes", "productivity", "settings", "about"];

function parse(): RouteId {
  const h = window.location.hash.replace(/^#\/?/, "").split(/[?/]/)[0] as RouteId;
  return ROUTE_IDS.includes(h) ? h : "dashboard";
}

export function useRoute(): RouteId {
  const [r, setR] = useState<RouteId>(parse);
  useEffect(() => {
    const on = () => setR(parse());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return r;
}

let pendingQuery = "";
let pendingAction = "";
export function navigate(id: RouteId, query = "", action = "") {
  pendingQuery = query;
  pendingAction = action;
  window.location.hash = `/${id}`;
  window.scrollTo({ top: 0 });
}
/** Pages call this on mount to pre-fill their search box after a global-search jump. */
export function consumePendingQuery(): string {
  const q = pendingQuery;
  pendingQuery = "";
  return q;
}

/** Pages call this on mount to run a dashboard quick action (e.g. "new"). */
export function consumePendingAction(): string {
  const a = pendingAction;
  pendingAction = "";
  return a;
}
