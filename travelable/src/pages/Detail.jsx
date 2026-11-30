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
    <article className="rounded-2xl bg-white border border-slate-200/90 shadow-sm p-4 flex flex-col gap-2 hover:border-teal-300 hover:shadow-md transition">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-lg font-bold text-slate-900">{item.name}</h3>
        <span className="text-xs font-medium rounded-full bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-0.5 shrink-0">{badge}</span>
      </div>
      <p className="text-sm text-slate-600">
        {item.category}{item.city ? ` · ${item.city}` : ""}
      </p>
      {Number.isFinite(item.distanceKm) && (
        <p className="text-sm font-semibold text-teal-700">{item.distanceKm} km away · straight-line distance</p>
      )}
      {item.description && <p className="text-sm text-slate-700">{item.description}</p>}
      {have.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5">
          {have.map((k) => (
            <li key={k} className="text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-full px-2.5 py-0.5">✓ {FEATURES[k]}</li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-slate-500">Accessibility details not mapped on OpenStreetMap.</p>
      )}
      <div className="mt-auto flex flex-wrap gap-2 pt-2">
        <a target="_blank" rel="noreferrer" href={mapsUrl} className="flex-1 text-center rounded-xl bg-teal-700 text-white py-2 px-3 text-sm font-semibold hover:bg-teal-800">
          View on Google Maps
        </a>
        {item.osmUrl && (
          <a target="_blank" rel="noreferrer" href={item.osmUrl} className="rounded-xl border border-slate-300 text-slate-700 py-2 px-3 text-sm font-medium hover:bg-slate-50">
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
    <div className="space-y-8 pt-4 border-t border-slate-200">
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Nearby hotels &amp; accommodation (within {radiusKm} km)</h2>
            <p className="text-sm text-slate-600">
              Ranked by straight-line distance from local catalog &amp; OpenStreetMap.
              {sources?.overpassStatus === "unavailable" && " Live OpenStreetMap lookup is temporarily busy; showing local database matches."}
            </p>
          </div>
          <label className="text-sm font-medium text-slate-700 flex items-center gap-2">
            Radius:
            <select value={radiusKm} onChange={(e) => setRadiusKm(Number(e.target.value))} className="border border-slate-300 rounded-lg px-3 py-1.5 bg-white">
              <option value={2}>2 km</option>
              <option value={5}>5 km</option>
              <option value={10}>10 km</option>
            </select>
          </label>
        </div>

        {loading && <p role="status" className="text-slate-600">Finding nearby hotels &amp; restaurants…</p>}
        {error && <p role="alert" className="text-red-700">Could not load nearby recommendations: {error}</p>}
        {!loading && !error && hotels.length === 0 && (
          <p className="text-sm text-slate-600">No hotels found within {radiusKm} km. Try expanding the radius to 10 km.</p>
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
          <h2 className="text-2xl font-bold text-slate-900">Nearby restaurants &amp; cafes (within {radiusKm} km)</h2>
          <p className="text-sm text-slate-600">
            Real eateries fetched via OpenStreetMap and cached locally.
          </p>
        </div>
        {!loading && !error && restaurants.length === 0 && (
          <p className="text-sm text-slate-600">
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
  if (loading) return <p role="status" className="p-8">Loading…</p>;
  if (error) return <p role="alert" className="p-8">{error}. <Link className="underline text-teal-700" to="/">Go home</Link></p>;
  const a = x.accessibility || {}, m = matchPercent(a, prefs), key = kind + ":" + x.id, on = favs.includes(key);
  const unverified = Boolean(x.accessibilityUnverified && Object.keys(a).length === 0);

  return (
    <div className="max-w-4xl mx-auto p-4 space-y-5">
      <button onClick={() => nav(-1)} className="text-sm font-medium text-teal-700 hover:text-teal-900 underline">← Back</button>
      <Photo item={x} kind={kind} className="h-72 rounded-2xl shadow-sm" />
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-900">{x.name}</h1>
            <p className="text-slate-600 mt-1">
              {x.city}{x.state && x.state !== x.city && `, ${x.state}`}{x.region && x.region !== "India" && ` · ${x.region} India`}
              {x.category && ` · ${x.category}`}
            </p>
          </div>
          {x.source && <span className="text-xs rounded-full bg-slate-100 text-slate-600 px-3 py-1 border border-slate-200">{x.source}</span>}
        </div>
        <p className="text-slate-700 leading-relaxed">{x.description}</p>

        {unverified ? (
          <p className="text-sm bg-amber-50 border border-amber-200 text-amber-900 p-3.5 rounded-xl">
            Accessibility features are not yet verified in the open dataset for this place. Please confirm access directly before travelling.
          </p>
        ) : (
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <p className="font-semibold text-slate-900">
              Accessibility score: <span className="text-teal-700">{accessibilityScore(a)}/100</span>
              {m !== null && <> · Match for your needs: <span className="text-emerald-700">{m}%</span></>}
            </p>
            <h2 className="text-lg font-semibold text-slate-900">Accessibility features</h2>
            <ul className="grid sm:grid-cols-2 gap-1.5 text-sm">
              {Object.entries(FEATURES).map(([k, l]) => (
                <li key={k} className={a[k] ? "text-emerald-800 font-medium" : "text-slate-500"}>
                  {a[k] ? "✓" : "✗"} {l} — {a[k] ? "listed as available" : "not listed"}
                </li>
              ))}
            </ul>
            <p className="text-xs text-slate-500">Demo data: confirm accessibility details with the provider before travelling.</p>
          </div>
        )}

        {x.price && <p className="text-xl font-bold text-slate-900">₹{x.price} <span className="text-base font-normal text-slate-500">{x.unit} (demo price)</span></p>}
        <div className="flex flex-wrap gap-2.5 pt-2">
          {["hotel", "vehicle", "guide"].includes(kind) && x.price && (
            <Link to={`/book/${kind}/${x.id}`} className="rounded-xl bg-teal-700 text-white px-6 py-3 font-semibold hover:bg-teal-800 shadow-xs">
              Book (mock)
            </Link>
          )}
          <button
            onClick={() => toggleFav(key)}
            aria-pressed={on}
            className={`rounded-xl border px-5 py-3 font-medium ${on ? "border-rose-300 bg-rose-50 text-rose-700" : "border-slate-300 text-slate-700 hover:bg-slate-50"}`}
          >
            {on ? "♥ Remove from favorites" : "♡ Add to favorites"}
          </button>
          <button onClick={() => navigator.clipboard?.writeText(location.href)} className="rounded-xl border border-slate-300 text-slate-700 px-5 py-3 font-medium hover:bg-slate-50">
            Copy link
          </button>
        </div>
        {x.location && <MapView item={x} />}
      </div>
      {kind === "destination" && x.location && <NearbyRecommendations destinationId={x.id} />}
    </div>
  );
}
