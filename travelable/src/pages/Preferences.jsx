import { useApp } from "../AppContext";
import { FEATURES } from "../utils/accessibilityUtils";

export default function Preferences() {
  const { prefs, setPrefs, user } = useApp();
  const toggle = (k) => setPrefs(prefs.includes(k) ? prefs.filter((p) => p !== k) : [...prefs, k]);
  return (
    <div className="max-w-xl mx-auto p-4 md:py-8 space-y-4">
      <h1 className="text-3xl font-extrabold text-white tracking-tight">Accessibility preferences</h1>
      {user && <p className="text-sm text-emerald-400">Signed in as {user.name} ({user.email}).</p>}
      <p className="text-zinc-400">Choose what you need. Listings are ranked by how many of these their data says they provide.</p>
      <fieldset className="space-y-2.5">
        <legend className="sr-only">Requirements</legend>
        {Object.entries(FEATURES).map(([k, l]) => (
          <label key={k} className="flex items-center gap-3 p-3.5 bg-zinc-900/70 border border-white/10 rounded-xl text-zinc-200 hover:border-emerald-400/40 cursor-pointer">
            <input type="checkbox" className="size-5 accent-emerald-400" checked={prefs.includes(k)} onChange={() => toggle(k)} />
            <span>{l}</span>
          </label>
        ))}
      </fieldset>
      <p role="status" className="text-sm text-zinc-400">Saved automatically ({prefs.length} selected).</p>
    </div>
  );
}
