import { useEffect, useState } from "react";
import { api } from "../api";
import { useApp } from "../AppContext";
import Card from "../components/Card";

const SETS = { destination: "destinations", hotel: "hotels", vehicle: "vehicles", guide: "guides" };

export default function Favorites() {
  const { favs } = useApp();
  const [loaded, setLoaded] = useState({ key: "", items: [] });
  const favKey = favs.join(",");
  useEffect(() => {
    const entries = favs
      .map((entry) => {
        const idx = entry.indexOf(":");
        if (idx < 0) return null;
        const kind = entry.slice(0, idx);
        const id = entry.slice(idx + 1);
        return SETS[kind] ? { kind, id, endpoint: SETS[kind] } : null;
      })
      .filter(Boolean);
    let cancelled = false;
    Promise.all(
      entries.map(({ kind, id, endpoint }) =>
        api(`/${endpoint}/${encodeURIComponent(id)}`)
          .then((item) => ({ kind, item }))
          .catch(() => null)
      )
    ).then((res) => {
      if (!cancelled) setLoaded({ key: favKey, items: res.filter(Boolean) });
    });
    return () => { cancelled = true; };
  }, [favs, favKey]);
  const mine = loaded.key === favKey ? loaded.items : null;
  return (
    <div className="max-w-6xl mx-auto p-4 md:py-8 space-y-5">
      <h1 className="text-3xl font-extrabold text-white tracking-tight">Favorites</h1>
      {mine && mine.length === 0 && <p className="text-zinc-400">No favorites yet. Tap ♡ on any listing.</p>}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{(mine || []).map(({ kind, item }) => <Card key={kind + item.id} kind={kind} item={item} />)}</div>
    </div>
  );
}
