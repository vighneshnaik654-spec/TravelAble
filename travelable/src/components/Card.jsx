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
        className={"object-cover w-full bg-slate-100 " + className}
      />
    );
  }
  return (
    <div
      role="img"
      aria-label={item.name + " (photo not added yet)"}
      className={"bg-linear-to-br from-teal-700 via-teal-800 to-slate-800 flex items-center justify-center text-5xl " + className}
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
    <article className="rounded-2xl bg-white border border-slate-200/90 shadow-sm overflow-hidden flex flex-col transition duration-200 hover:-translate-y-1 hover:border-teal-300 hover:shadow-lg hover:shadow-teal-950/5">
      <Photo item={item} kind={kind} className="h-44" />
      <div className="p-4 flex-1 flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-lg font-bold text-slate-900 leading-snug">{item.name}</h3>
          {item.category && (
            <span className="shrink-0 text-xs font-medium rounded-full bg-teal-50 text-teal-800 border border-teal-200/80 px-2.5 py-0.5">
              {item.category}
            </span>
          )}
        </div>
        <p className="text-sm text-slate-600">
          {item.city}{item.state && item.state !== item.city && `, ${item.state}`}
        </p>
        {Number.isFinite(item.distanceKm) && (
          <p className="text-sm font-medium text-teal-700">{item.distanceKm} km away · straight-line distance</p>
        )}
        {item.price && (
          <p className="font-semibold text-slate-900">
            ₹{item.price} <span className="text-sm font-normal text-slate-500">{item.unit} · demo price</span>
          </p>
        )}
        {unverified ? (
          <p className="text-xs text-slate-500">Accessibility not yet mapped ({item.source || "open data"})</p>
        ) : (
          <p className="text-sm text-slate-700">
            Accessibility score: <b className="text-teal-800">{accessibilityScore(item.accessibility)}/100</b>
            {m !== null && <> · Match for you: <b className="text-emerald-700">{m}%</b></>}
          </p>
        )}
        {have.length > 0 && (
          <ul className="flex flex-wrap gap-1.5">
            {have.slice(0, 4).map((k) => (
              <li key={k} className="text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200/80 rounded-full px-2.5 py-0.5">
                ✓ {FEATURES[k]}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-auto flex gap-2 pt-3">
          <Link to={`/${kind}/${item.id}`} className="flex-1 text-center rounded-xl bg-teal-700 text-white py-2.5 font-semibold hover:bg-teal-800 shadow-xs">
            View details
          </Link>
          <button
            onClick={() => toggleFav(key)}
            aria-pressed={on}
            aria-label={(on ? "Remove from" : "Add to") + " favorites: " + item.name}
            className={`rounded-xl border px-3.5 text-xl ${
              on ? "border-rose-300 bg-rose-50 text-rose-600" : "border-slate-300 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {on ? "♥" : "♡"}
          </button>
        </div>
      </div>
    </article>
  );
}
