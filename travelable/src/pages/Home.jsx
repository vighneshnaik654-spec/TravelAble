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
      <section className="relative overflow-hidden px-4 pt-14 pb-16 md:pt-20 md:pb-20 text-center">
        <div className="max-w-3xl mx-auto space-y-6 relative">
          <div className="inline-flex items-center justify-center rounded-2xl bg-white/95 px-5 py-3 shadow-2xl shadow-emerald-500/15 ring-1 ring-white/20">
            <img src="/images/travelable-logo.png" alt="TravelAble logo" className="h-14 w-auto object-contain" />
          </div>

          <div className="flex justify-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-medium text-zinc-300 backdrop-blur-md">
              <span className="size-2 rounded-full bg-emerald-400" />
              {data?.total ? `${data.total.toLocaleString()} Indian destinations` : "10,000+ Indian destinations"} · 5 km hotel &amp; restaurant picks
            </span>
          </div>

          <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight bg-linear-to-b from-white via-zinc-100 to-zinc-400 bg-clip-text text-transparent">
            Travel India Without Limits
          </h1>
          <p className="max-w-2xl mx-auto text-zinc-400 text-base md:text-lg leading-relaxed">
            Discover accessible destinations across India with nearby hotels, restaurants, vehicles, and guides tailored to your mobility and sensory needs.
          </p>

          <form
            onSubmit={(e) => { e.preventDefault(); nav("/destinations?search=" + encodeURIComponent(q)); }}
            className="max-w-2xl mx-auto flex flex-col sm:flex-row gap-2.5 bg-zinc-900/80 p-2.5 rounded-2xl border border-white/15 shadow-2xl shadow-black/50 backdrop-blur-xl ring-1 ring-emerald-400/10"
          >
            <label className="flex-1 text-left">
              <span className="sr-only">Where do you want to go?</span>
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search city, state, fort, temple, beach…"
                className="w-full rounded-xl px-4 py-3.5 bg-zinc-950/70 text-white border border-white/10"
              />
            </label>
            <button className="rounded-xl bg-linear-to-r from-sky-500 to-emerald-500 hover:brightness-110 text-zinc-950 px-7 py-3.5 font-bold shadow-lg shadow-emerald-500/20 cursor-pointer">
              Explore
            </button>
          </form>

          <div className="flex justify-center">
            <Link
              to="/ai-assistant"
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-2 text-sm font-semibold text-emerald-300 hover:bg-emerald-500/20"
            >
              ✨ Plan your accessible India trip with Gemini AI →
            </Link>
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 pb-14 space-y-10">
        <div className="space-y-4">
          <h2 className="text-2xl font-bold text-white tracking-tight">Travel by accessibility need</h2>
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {NEEDS.map(([label, keys]) => (
              <button
                key={label}
                onClick={() => { setPrefs(keys); nav("/destinations"); }}
                className="bg-zinc-900/65 backdrop-blur-md border border-white/10 rounded-2xl p-4 text-left shadow-lg shadow-black/25 hover:border-emerald-400/40 hover:bg-zinc-900/90 hover:-translate-y-0.5 cursor-pointer"
              >
                <b className="text-white block mb-1">{label}</b>
                <span className="text-sm text-zinc-400">{keys.map((k) => FEATURES[k]).join(", ")}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-2xl font-bold text-white tracking-tight">
              Popular destinations{" "}
              <span className="text-sm font-medium text-emerald-400">
                ({data?.total ? `${data.total.toLocaleString()} places across India` : "demo data"})
              </span>
            </h2>
            <Link to="/destinations" className="text-sm font-semibold text-sky-400 hover:text-emerald-300 underline">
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
