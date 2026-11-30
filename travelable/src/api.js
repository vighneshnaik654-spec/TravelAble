import { useState, useEffect } from "react";
const BASE = import.meta.env.VITE_API_URL || (import.meta.env.PROD ? "/api" : "http://localhost:5000/api");
export async function api(path, { method = "GET", body } = {}) {
  const token = localStorage.getItem("token");
  const r = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", ...(token && { Authorization: "Bearer " + token }) }, body: body && JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "Request failed");
  return d;
}
export function useFetch(path) {
  const [s, set] = useState({ path: null, data: null, error: null });
  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    api(path)
      .then((data) => { if (!cancelled) set({ path, data, error: null }); })
      .catch((e) => { if (!cancelled) set({ path, data: null, error: e.message }); });
    return () => { cancelled = true; };
  }, [path]);
  if (!path) return { data: null, loading: false, error: null };
  if (s.path !== path) return { data: null, loading: true, error: null };
  return { data: s.data, loading: false, error: s.error };
}
