import { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useFetch } from "../api";
import { useApp } from "../AppContext";
import Card, { Photo } from "../components/Card";
import MapView from "../components/MapView";
import { FEATURES, accessibilityScore, matchPercent } from "../utils/accessibilityUtils";

function ExternalPlaceCard({ item, badge }) {
  const lat = item.location?.latitude;
  const lon = item.location?.longitude;
  const mapsUrl = Number.isFinite(lat) && Number.isFinite(lon)
    ? `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.name)}`;
  const have = Object.keys(item.accessibility || {}).filter((k) => item.accessibility[k]);

  return (
    <article className="rounded-2xl bg-zinc-900/75 backdrop-blur-md border border-white/10 shadow-xl shadow-black/30 p-4 flex flex-col gap-2 hover:border-emerald-400/40 transition">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-lg font-bold text-white">{item.name}</h3>
        <span className="text-xs font-medium rounded-full bg-amber-500/10 text-amber-300 border border-amber-400/20 px-2.5 py-0.5 shrink-0">{badge}</span>
      </div>
      <p className="text-sm text-zinc-400">
        {item.category}{item.city ? ` · ${item.city}` : ""}
      </p>
      {Number.isFinite(item.distanceKm) && (
        <p className="text-sm font-semibold text-emerald-400">{item.distanceKm} km away · straight-line distance</p>
      )}
      {item.description && <p className="text-sm text-zinc-300">{item.description}</p>}
      {have.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5">
          {have.map((k) => (
            <li key={k} className="text-xs font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-400/20 rounded-full px-2.5 py-0.5">✓ {FEATURES[k]}</li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-zinc-500">Accessibility details not mapped on OpenStreetMap.</p>
      )}
      <div className="mt-auto flex flex-wrap gap-2 pt-2">
        <a target="_blank" rel="noreferrer" href={mapsUrl} className="flex-1 text-center rounded-xl bg-linear-to-r from-sky-500 to-emerald-500 text-zinc-950 py-2 px-3 text-sm font-semibold hover:brightness-110">
          View on Google Maps
        </a>
        {item.osmUrl && (
          <a target="_blank" rel="noreferrer" href={item.osmUrl} className="rounded-xl border border-white/15 bg-white/5 text-zinc-200 py-2 px-3 text-sm font-medium hover:bg-white/10">
            OSM
          </a>
        )}
      </div>
    </article>
  );
}

function NearbyRecommendations({ destinationId }) {
  const [radiusKm, setRadiusKm] = useState(5);
  const { data, loading, error } = useFetch(
    `/destinations/${encodeURIComponent(destinationId)}/nearby-recommendations?radiusKm=${radiusKm}`
  );
  const hotels = data?.hotels || [];
  const restaurants = data?.restaurants || [];
  const sources = data?.sources;

  return (
    <div className="space-y-8 pt-6 border-t border-white/10">
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-2xl font-bold text-white">Nearby hotels &amp; accommodation (within {radiusKm} km)</h2>
            <p className="text-sm text-zinc-400">
              Ranked by straight-line distance from local catalog &amp; OpenStreetMap.
              {sources?.overpassStatus === "unavailable" && " Live OpenStreetMap lookup is temporarily busy; showing local database matches."}
            </p>
          </div>
          <label className="text-sm font-medium text-zinc-300 flex items-center gap-2">
            Radius:
            <select value={radiusKm} onChange={(e) => setRadiusKm(Number(e.target.value))} className="border rounded-xl px-3 py-1.5">
              <option value={2}>2 km</option>
              <option value={5}>5 km</option>
              <option value={10}>10 km</option>
            </select>
          </label>
        </div>

        {loading && <p role="status" className="text-zinc-400">Finding nearby hotels &amp; restaurants…</p>}
        {error && <p role="alert" className="text-rose-400">Could not load nearby recommendations: {error}</p>}
        {!loading && !error && hotels.length === 0 && (
          <p className="text-sm text-zinc-400">No hotels found within {radiusKm} km. Try expanding the radius to 10 km.</p>
        )}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {hotels.map((hotel) =>
            hotel.osmUrl
              ? <ExternalPlaceCard key={hotel.id} item={hotel} badge={hotel.category || "Hotel"} />
              : <Card key={hotel.id} kind="hotel" item={hotel} />
          )}
        </div>
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-2xl font-bold text-white">Nearby restaurants &amp; cafes (within {radiusKm} km)</h2>
          <p className="text-sm text-zinc-400">
            Real eateries fetched via OpenStreetMap and cached locally.
          </p>
        </div>
        {!loading && !error && restaurants.length === 0 && (
          <p className="text-sm text-zinc-400">
            {sources?.overpassStatus === "unavailable"
              ? "OpenStreetMap lookup is currently busy. Please refresh in a moment to load nearby restaurants."
              : `No mapped restaurants found on OpenStreetMap within ${radiusKm} km.`}
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {restaurants.map((r) => <ExternalPlaceCard key={r.id} item={r} badge={r.category || "Restaurant"} />)}
        </div>
      </section>
    </div>
  );
}

export default function Detail({ kind, endpoint }) {
  const { id } = useParams(), nav = useNavigate();
  const { data: x, loading, error } = useFetch(`/${endpoint}/${id}`);
  const { prefs, favs, toggleFav } = useApp();
  if (loading) return <p role="status" className="p-8 text-zinc-400">Loading…</p>;
  if (error) return <p role="alert" className="p-8 text-rose-400">{error}. <Link className="underline text-emerald-400" to="/">Go home</Link></p>;
  const a = x.accessibility || {}, m = matchPercent(a, prefs), key = kind + ":" + x.id, on = favs.includes(key);
  const unverified = Boolean(x.accessibilityUnverified && Object.keys(a).length === 0);

  return (
    <div className="max-w-4xl mx-auto p-4 md:py-8 space-y-5">
      <button onClick={() => nav(-1)} className="text-sm font-medium text-sky-400 hover:text-emerald-300 underline cursor-pointer">← Back</button>
      <Photo item={x} kind={kind} className="h-72 rounded-2xl border border-white/10 shadow-2xl shadow-black/40" />
      <div className="bg-zinc-900/75 backdrop-blur-xl border border-white/10 rounded-2xl p-6 shadow-2xl shadow-black/40 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 className="text-3xl font-extrabold text-white">{x.name}</h1>
            <p className="text-zinc-400 mt-1">
              {x.city}{x.state && x.state !== x.city && `, ${x.state}`}{x.region && x.region !== "India" && ` · ${x.region} India`}
              {x.category && ` · ${x.category}`}
            </p>
          </div>
          {x.source && <span className="text-xs rounded-full bg-white/5 text-zinc-300 px-3 py-1 border border-white/10">{x.source}</span>}
        </div>
        <p className="text-zinc-300 leading-relaxed">{x.description}</p>

        {unverified ? (
          <p className="text-sm bg-amber-500/10 border border-amber-400/25 text-amber-200 p-3.5 rounded-xl">
            Accessibility features are not yet verified in the open dataset for this place. Please confirm access directly before travelling.
          </p>
        ) : (
          <div className="space-y-2 pt-3 border-t border-white/10">
            <p className="font-semibold text-white">
              Accessibility score: <span className="text-sky-300">{accessibilityScore(a)}/100</span>
              {m !== null && <> · Match for your needs: <span className="text-emerald-400">{m}%</span></>}
            </p>
            <h2 className="text-lg font-semibold text-white">Accessibility features</h2>
            <ul className="grid sm:grid-cols-2 gap-1.5 text-sm">
              {Object.entries(FEATURES).map(([k, l]) => (
                <li key={k} className={a[k] ? "text-emerald-300 font-medium" : "text-zinc-500"}>
                  {a[k] ? "✓" : "✗"} {l} — {a[k] ? "listed as available" : "not listed"}
                </li>
              ))}
            </ul>
            <p className="text-xs text-zinc-500">Demo data: confirm accessibility details with the provider before travelling.</p>
          </div>
        )}

        {x.price && <p className="text-xl font-bold text-white">₹{x.price} <span className="text-base font-normal text-zinc-400">{x.unit} (demo price)</span></p>}
        <div className="flex flex-wrap gap-2.5 pt-2">
          {["hotel", "vehicle", "guide"].includes(kind) && x.price && (
            <Link to={`/book/${kind}/${x.id}`} className="rounded-xl bg-linear-to-r from-sky-500 to-emerald-500 text-zinc-950 px-6 py-3 font-semibold hover:brightness-110 shadow-xs">
              Book &amp; Pay
            </Link>
          )}
          <button
            onClick={() => toggleFav(key)}
            aria-pressed={on}
            className={`rounded-xl border px-5 py-3 font-medium cursor-pointer ${on ? "border-rose-400/40 bg-rose-500/15 text-rose-300" : "border-white/15 bg-white/5 text-zinc-200 hover:bg-white/10"}`}
          >
            {on ? "♥ Remove from favorites" : "♡ Add to favorites"}
          </button>
          <button onClick={() => navigator.clipboard?.writeText(location.href)} className="rounded-xl border border-white/15 bg-white/5 text-zinc-200 px-5 py-3 font-medium hover:bg-white/10 cursor-pointer">
            Copy link
          </button>
        </div>
        {x.location && <MapView item={x} />}
      </div>
      {kind === "destination" && x.location && <NearbyRecommendations destinationId={x.id} />}
    </div>
  );
}
