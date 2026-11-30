import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useFetch } from "../api";
import { useApp } from "../AppContext";
import Card from "../components/Card";
import { FEATURES } from "../utils/accessibilityUtils";

const NEEDS = [
  ["Wheelchair user", ["wheelchair", "ramps", "accessibleToilet"]],
  ["Limited mobility", ["stepFreeAccess", "elevator"]],
  ["Hearing impairment", ["hearingAssistance"]],
  ["Visual impairment", ["audioAssistance", "braille"]]
];

export default function Home() {
  const [q, setQ] = useState("");
  const nav = useNavigate();
  const { setPrefs } = useApp();
  const { data } = useFetch("/destinations?paginated=1&limit=3");
  const featured = data?.items || [];

  return (
    <div>
      <section className="relative overflow-hidden bg-linear-to-br from-teal-950 via-teal-900 to-slate-900 text-white px-4 py-14 md:py-20 text-center">
        <div className="max-w-3xl mx-auto space-y-5 relative">
          <div className="inline-flex items-center justify-center rounded-2xl bg-white/95 px-5 py-3 shadow-lg">
            <img src="/images/travelable-logo.png" alt="TravelAble logo" className="h-16 w-auto object-contain" />
          </div>
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight">
            Travel India Without Limits
          </h1>
          <p className="max-w-2xl mx-auto text-teal-100/90 text-lg">
            Explore 10,000+ Indian destinations with nearby hotel &amp; restaurant recommendations within 5 km.
          </p>
          <form
            onSubmit={(e) => { e.preventDefault(); nav("/destinations?search=" + encodeURIComponent(q)); }}
            className="max-w-xl mx-auto flex flex-col sm:flex-row gap-2.5 bg-white/10 p-2 rounded-2xl border border-white/15 backdrop-blur-xs"
          >
            <label className="flex-1 text-left">
              <span className="sr-only">Where do you want to go?</span>
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search city, state, fort, temple, beach…"
                className="w-full rounded-xl px-4 py-3 bg-white text-slate-900 border-0 shadow-xs"
              />
            </label>
            <button className="rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 px-7 py-3 font-bold shadow-sm cursor-pointer">
              Search
            </button>
          </form>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 py-10 space-y-6">
        <div className="space-y-3">
          <h2 className="text-2xl font-bold text-slate-900">Travel by accessibility need</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {NEEDS.map(([label, keys]) => (
              <button
                key={label}
                onClick={() => { setPrefs(keys); nav("/destinations"); }}
                className="bg-white border border-slate-200 rounded-2xl p-4 text-left shadow-xs hover:border-teal-400 hover:bg-teal-50/50 hover:shadow-md cursor-pointer"
              >
                <b className="text-slate-900 block mb-1">{label}</b>
                <span className="text-sm text-slate-600">{keys.map((k) => FEATURES[k]).join(", ")}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4 pt-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-2xl font-bold text-slate-900">
              Popular destinations{" "}
              <span className="text-sm font-medium text-teal-700">
                ({data?.total ? `${data.total.toLocaleString()} places across India` : "demo data"})
              </span>
            </h2>
            <Link to="/destinations" className="text-sm font-semibold text-teal-700 hover:text-teal-900 underline">
              See all destinations →
            </Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((d) => <Card key={d.id} kind="destination" item={d} />)}
          </div>
        </div>
      </section>
    </div>
  );
}
