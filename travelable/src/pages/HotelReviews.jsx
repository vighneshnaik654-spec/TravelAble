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
    <section className="max-w-5xl mx-auto p-4 space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">Hotel reviews</h1>
        <p className="text-slate-700">
          A sample of guest reviews for hotels in Italy. Reviews are historical and do not indicate
          current prices, availability, ratings, or verified accessibility information.
        </p>
        <p className="text-sm text-slate-600">
          Source: <a className="underline" href="https://huggingface.co/datasets/crawlfeeds/Booking-Hotel-Reviews-Dataset">Crawl Feeds, Booking.com Hotel Reviews Dataset</a>.
          Used under <a className="underline" href="https://creativecommons.org/licenses/by-nc/4.0/">CC BY-NC 4.0</a> for noncommercial purposes.
          Reviewer names, reviewer countries, and direct review URLs were removed.
        </p>
      </header>

      <form className="flex gap-2" onSubmit={search}>
        <label className="sr-only" htmlFor="hotel-review-search">Search reviews</label>
        <input
          id="hotel-review-search"
          className="min-w-0 flex-1 rounded-lg border p-3"
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder="Search hotel, location, or review"
        />
        <button className="rounded-lg bg-teal-700 px-5 py-3 text-white" type="submit">Search</button>
      </form>

      {loading && <p role="status">Loading reviews…</p>}
      {error && <p role="alert">Could not load reviews: {error}</p>}
      {!loading && !error && <p className="text-sm text-slate-600">Showing {items.length ? page * PAGE_SIZE + 1 : 0}–{Math.min((page + 1) * PAGE_SIZE, total)} of {total} reviews.</p>}

      <div className="space-y-4">
        {items.map((review) => (
          <article key={review.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <div>
              <h2 className="text-xl font-semibold">{review.hotelName}</h2>
              <p className="text-sm text-slate-600">{review.hotelAddress} · {review.country}</p>
            </div>
            <h3 className="font-medium">{review.reviewTitle || "Guest review"}</h3>
            {review.positiveReview && <p><strong>Positive:</strong> {review.positiveReview}</p>}
            {review.negativeReview && <p><strong>Negative:</strong> {review.negativeReview}</p>}
            <p className="text-sm text-slate-600">
              {review.stayedAt && `${review.stayedAt} · `}
              {review.reviewedAt && `Reviewed ${review.reviewedAt}`}
              {review.tags && ` · ${review.tags}`}
            </p>
          </article>
        ))}
        {!loading && !error && items.length === 0 && <p>No matching reviews found.</p>}
      </div>

      {total > PAGE_SIZE && (
        <nav className="flex items-center justify-between" aria-label="Review pages">
          <button
            className="rounded-lg border px-4 py-2 disabled:opacity-50"
            disabled={page === 0 || loading}
            onClick={() => setPage((current) => current - 1)}
          >Previous</button>
          <span>Page {page + 1} of {Math.ceil(total / PAGE_SIZE)}</span>
          <button
            className="rounded-lg border px-4 py-2 disabled:opacity-50"
            disabled={(page + 1) * PAGE_SIZE >= total || loading}
            onClick={() => setPage((current) => current + 1)}
          >Next</button>
        </nav>
      )}
    </section>
  );
}
