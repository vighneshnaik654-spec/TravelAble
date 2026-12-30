import { useState } from "react";
import { Link } from "react-router-dom";
import { useApp } from "../AppContext";
import { accessibilityScore, matchPercent, FEATURES } from "../utils/accessibilityUtils";

const ICON = { destination: "🏞️", hotel: "🏨", vehicle: "🚐", guide: "🧑‍🏫", transport: "🚆" };

export function Photo({ item, kind, className = "" }) {
  const [bad, setBad] = useState(false);
  if (item.images?.[0] && !bad) {
    return (
      <img
        src={item.images[0]}
        alt={item.name}
        loading="lazy"
        onError={() => setBad(true)}
        className={"object-cover w-full bg-zinc-900 " + className}
      />
    );
  }
  return (
    <div
      role="img"
      aria-label={item.name + " (photo not added yet)"}
      className={"bg-linear-to-br from-slate-900 via-sky-950 to-emerald-950 flex items-center justify-center text-5xl " + className}
    >
      {ICON[kind]}
    </div>
  );
}

export default function Card({ kind, item }) {
  const { prefs, favs, toggleFav } = useApp();
  const key = kind + ":" + item.id;
  const on = favs.includes(key);
  const m = matchPercent(item.accessibility, prefs);
  const have = Object.keys(item.accessibility || {}).filter((k) => item.accessibility[k]);
  const unverified = Boolean(item.accessibilityUnverified && have.length === 0);

  return (
    <article className="rounded-2xl bg-zinc-900/75 backdrop-blur-md border border-white/10 shadow-xl shadow-black/30 overflow-hidden flex flex-col transition duration-200 hover:-translate-y-1 hover:border-emerald-400/40 hover:shadow-2xl hover:shadow-emerald-950/25">
      <Photo item={item} kind={kind} className="h-44" />
      <div className="p-4 flex-1 flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-lg font-bold text-white leading-snug">{item.name}</h3>
          {item.category && (
            <span className="shrink-0 text-xs font-medium rounded-full bg-sky-500/10 text-sky-300 border border-sky-400/20 px-2.5 py-0.5">
              {item.category}
            </span>
          )}
        </div>
        <p className="text-sm text-zinc-400">
          {item.city}{item.state && item.state !== item.city && `, ${item.state}`}
        </p>
        {Number.isFinite(item.distanceKm) && (
          <p className="text-sm font-medium text-emerald-400">{item.distanceKm} km away · straight-line distance</p>
        )}
        {item.price && (
          <p className="font-semibold text-white">
            ₹{item.price} <span className="text-sm font-normal text-zinc-400">{item.unit} · demo price</span>
          </p>
        )}
        {unverified ? (
          <p className="text-xs text-zinc-500">Accessibility not yet mapped ({item.source || "open data"})</p>
        ) : (
          <p className="text-sm text-zinc-300">
            Accessibility score: <b className="text-sky-300">{accessibilityScore(item.accessibility)}/100</b>
            {m !== null && <> · Match for you: <b className="text-emerald-400">{m}%</b></>}
          </p>
        )}
        {have.length > 0 && (
          <ul className="flex flex-wrap gap-1.5">
            {have.slice(0, 4).map((k) => (
              <li key={k} className="text-xs font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-400/20 rounded-full px-2.5 py-0.5">
                ✓ {FEATURES[k]}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-auto flex gap-2 pt-3">
          <Link to={`/${kind}/${item.id}`} className="flex-1 text-center rounded-xl bg-linear-to-r from-sky-500 to-emerald-500 text-zinc-950 py-2.5 font-semibold hover:brightness-110 shadow-xs">
            View details
          </Link>
          <button
            onClick={() => toggleFav(key)}
            aria-pressed={on}
            aria-label={(on ? "Remove from" : "Add to") + " favorites: " + item.name}
            className={`rounded-xl border px-3.5 text-xl cursor-pointer ${
              on ? "border-rose-400/40 bg-rose-500/15 text-rose-400" : "border-white/15 bg-white/5 text-zinc-300 hover:bg-white/10"
            }`}
          >
            {on ? "♥" : "♡"}
          </button>
        </div>
      </div>
    </article>
  );
}
