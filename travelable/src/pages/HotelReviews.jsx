import { useState } from "react";
import { useFetch } from "../api";

const PAGE_SIZE = 20;

export default function HotelReviews() {
  const [term, setTerm] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const { data, loading, error } = useFetch(
    `/hotel-reviews?limit=${PAGE_SIZE}&skip=${page * PAGE_SIZE}&search=${encodeURIComponent(query)}`
  );
  const items = data?.items || [];
  const total = data?.total || 0;

  function search(event) {
    event.preventDefault();
    setPage(0);
    setQuery(term.trim());
  }

  return (
    <section className="max-w-5xl mx-auto p-4 md:py-8 space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-extrabold text-white tracking-tight">Hotel reviews</h1>
        <p className="text-zinc-300">
          A sample of guest reviews for hotels in Italy. Reviews are historical and do not indicate
          current prices, availability, ratings, or verified accessibility information.
        </p>
        <p className="text-sm text-zinc-400">
          Source: <a className="underline text-sky-400 hover:text-emerald-300" href="https://huggingface.co/datasets/crawlfeeds/Booking-Hotel-Reviews-Dataset">Crawl Feeds, Booking.com Hotel Reviews Dataset</a>.
          Used under <a className="underline text-sky-400 hover:text-emerald-300" href="https://creativecommons.org/licenses/by-nc/4.0/">CC BY-NC 4.0</a> for noncommercial purposes.
          Reviewer names, reviewer countries, and direct review URLs were removed.
        </p>
      </header>

      <form className="flex gap-2" onSubmit={search}>
        <label className="sr-only" htmlFor="hotel-review-search">Search reviews</label>
        <input
          id="hotel-review-search"
          className="min-w-0 flex-1 rounded-xl border p-3"
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder="Search hotel, location, or review"
        />
        <button className="rounded-xl bg-linear-to-r from-sky-500 to-emerald-500 px-5 py-3 font-semibold text-zinc-950 hover:brightness-110 cursor-pointer" type="submit">
          Search
        </button>
      </form>

      {loading && <p role="status" className="text-zinc-400">Loading reviews…</p>}
      {error && <p role="alert" className="text-rose-400">Could not load reviews: {error}</p>}
      {!loading && !error && (
        <p className="text-sm text-zinc-400">
          Showing {items.length ? page * PAGE_SIZE + 1 : 0}–{Math.min((page + 1) * PAGE_SIZE, total)} of {total} reviews.
        </p>
      )}

      <div className="space-y-4">
        {items.map((review) => (
          <article key={review.id} className="rounded-2xl border border-white/10 bg-zinc-900/75 backdrop-blur-md p-5 shadow-lg shadow-black/25 space-y-3">
            <div>
              <h2 className="text-xl font-bold text-white">{review.hotelName}</h2>
              <p className="text-sm text-zinc-400">{review.hotelAddress} · {review.country}</p>
            </div>
            <h3 className="font-semibold text-emerald-300">{review.reviewTitle || "Guest review"}</h3>
            {review.positiveReview && <p className="text-zinc-300"><strong className="text-white">Positive:</strong> {review.positiveReview}</p>}
            {review.negativeReview && <p className="text-zinc-300"><strong className="text-white">Negative:</strong> {review.negativeReview}</p>}
            <p className="text-sm text-zinc-400">
              {review.stayedAt && `${review.stayedAt} · `}
              {review.reviewedAt && `Reviewed ${review.reviewedAt}`}
              {review.tags && ` · ${review.tags}`}
            </p>
          </article>
        ))}
        {!loading && !error && items.length === 0 && <p className="text-zinc-400">No matching reviews found.</p>}
      </div>

      {total > PAGE_SIZE && (
        <nav className="flex items-center justify-between" aria-label="Review pages">
          <button
            className="rounded-xl border border-white/15 bg-white/5 text-zinc-200 px-4 py-2 text-sm disabled:opacity-40 cursor-pointer"
            disabled={page === 0 || loading}
            onClick={() => setPage((current) => current - 1)}
          >
            Previous
          </button>
          <span className="text-sm text-zinc-400">Page <b className="text-white">{page + 1}</b> of {Math.ceil(total / PAGE_SIZE)}</span>
          <button
            className="rounded-xl border border-white/15 bg-white/5 text-zinc-200 px-4 py-2 text-sm disabled:opacity-40 cursor-pointer"
            disabled={(page + 1) * PAGE_SIZE >= total || loading}
            onClick={() => setPage((current) => current + 1)}
          >
            Next
          </button>
        </nav>
      )}
    </section>
  );
}
