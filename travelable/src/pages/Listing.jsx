import { useSearchParams } from "react-router-dom";
import { useFetch } from "../api";
import { useApp } from "../AppContext";
import Card from "../components/Card";
import { matchPercent } from "../utils/accessibilityUtils";

const PAGE_SIZE = 24;

export default function Listing({ kind, endpoint, title, filterKey }) {
  const [sp, setSp] = useSearchParams();
  const search = sp.get("search") || "";
  const filter = sp.get(filterKey) || "";
  const stateFilter = sp.get("state") || "";
  const page = Math.max(0, Number.parseInt(sp.get("page") || "0", 10) || 0);
  const { prefs } = useApp();

  const qs = new URLSearchParams({
    paginated: "1",
    limit: String(PAGE_SIZE),
    skip: String(page * PAGE_SIZE),
    ...(search && { search }),
    ...(filter && { [filterKey]: filter }),
    ...(kind === "destination" && stateFilter && { state: stateFilter })
  });

  const { data, loading, error } = useFetch(`/${endpoint}?${qs}`);
  const { data: filterOptions } = useFetch(`/${endpoint}/filters?field=${encodeURIComponent(filterKey)}`);
  const { data: stateOptions } = useFetch(kind === "destination" ? `/${endpoint}/filters?field=state` : null);

  const items = data?.items || [];
  const total = data?.total ?? 0;
  const options = filterOptions || [];
  const states = stateOptions || [];

  const setParam = (k, v) => {
    const n = new URLSearchParams(sp);
    if (v) n.set(k, v);
    else n.delete(k);
    n.delete("page");
    setSp(n);
  };

  const setPage = (nextPage) => {
    const n = new URLSearchParams(sp);
    if (nextPage > 0) n.set("page", String(nextPage));
    else n.delete("page");
    setSp(n);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const sorted = prefs.length
    ? [...items].sort((a, b) => (matchPercent(b.accessibility, prefs) || 0) - (matchPercent(a.accessibility, prefs) || 0))
    : items;

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="max-w-6xl mx-auto p-4 space-y-4">
      <h1 className="text-3xl font-bold">{title}</h1>
      <p className="text-sm text-slate-600">
        {kind === "destination"
          ? "Curated demo places plus open geographic data across India (Wikidata & GeoNames)."
          : kind === "hotel"
            ? "Curated demo hotels plus Indian hotel locations from GeoNames."
            : "Demo data."}{" "}
        {prefs.length
          ? "Results on each page are ordered by how well listings match your accessibility needs."
          : "Set your needs under Accessibility to personalise results."}
      </p>

      <div className={`grid gap-3 ${kind === "destination" ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
        <label className="block">
          Search
          <input
            value={search}
            onChange={(e) => setParam("search", e.target.value)}
            placeholder="Name, city, state, category…"
            className="mt-1 w-full border rounded-lg p-3"
          />
        </label>
        <label className="block">
          Filter by {filterKey}
          <select value={filter} onChange={(e) => setParam(filterKey, e.target.value)} className="mt-1 w-full border rounded-lg p-3">
            <option value="">All</option>
            {options.map((o) => <option key={o}>{o}</option>)}
          </select>
        </label>
        {kind === "destination" && (
          <label className="block">
            Filter by state
            <select value={stateFilter} onChange={(e) => setParam("state", e.target.value)} className="mt-1 w-full border rounded-lg p-3">
              <option value="">All states &amp; UTs</option>
              {states.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
        )}
      </div>

      {loading && <p role="status">Loading…</p>}
      {error && <p role="alert" className="text-red-800">Could not load data: {error}. Is the backend running on port 5000?</p>}
      {!loading && !error && (
        <p className="text-sm text-slate-600">
          Showing {items.length ? page * PAGE_SIZE + 1 : 0}–{Math.min((page + 1) * PAGE_SIZE, total)} of {total.toLocaleString()} results.
        </p>
      )}
      {!loading && !error && sorted.length === 0 && <p role="status">No results found for your search and filters.</p>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sorted.map((i) => <Card key={i.id} kind={kind} item={i} />)}
      </div>

      {total > PAGE_SIZE && (
        <nav className="flex items-center justify-between pt-2" aria-label="Pagination">
          <button
            className="rounded-lg border px-4 py-2 disabled:opacity-50"
            disabled={page === 0 || loading}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </button>
          <span className="text-sm">Page {page + 1} of {totalPages.toLocaleString()}</span>
          <button
            className="rounded-lg border px-4 py-2 disabled:opacity-50"
            disabled={page + 1 >= totalPages || loading}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </nav>
      )}
    </div>
  );
}
