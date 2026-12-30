import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useApp } from "../AppContext";

const BADGE = {
  paid: "bg-emerald-500/15 text-emerald-300 border-emerald-400/30",
  refunded: "bg-sky-500/15 text-sky-300 border-sky-400/30",
  pending: "bg-amber-500/15 text-amber-300 border-amber-400/30",
  failed: "bg-rose-500/15 text-rose-300 border-rose-400/30",
  unpaid: "bg-white/5 text-zinc-300 border-white/15"
};

export default function Bookings() {
  const { user } = useApp();
  const [list, setList] = useState(null);
  const [err, setErr] = useState("");
  const load = () => api("/bookings").then(setList).catch((e) => setErr(e.message));
  useEffect(() => { if (user) load(); }, [user]);
  if (!user) return <p className="p-8 text-zinc-300">Please <Link className="underline text-emerald-400" to="/login">log in</Link> to see bookings.</p>;
  const cancel = (id) => api("/bookings/" + id, { method: "DELETE" }).then(load).catch((e) => setErr(e.message));

  return (
    <div className="max-w-3xl mx-auto p-4 md:py-8 space-y-4">
      <h1 className="text-3xl font-extrabold text-white tracking-tight">My bookings</h1>
      {err && <p role="alert" className="text-rose-400">{err}</p>}
      {list?.length === 0 && <p className="text-zinc-400">No bookings yet. Book a hotel, vehicle or guide from its details page.</p>}
      {list?.map((b) => {
        const payState = b.paymentStatus || "unpaid";
        const isCancelled = String(b.status || "").startsWith("Cancelled");
        return (
          <article key={b.id} className="bg-zinc-900/75 backdrop-blur-md border border-white/10 rounded-2xl p-5 shadow-lg shadow-black/25 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-lg text-white">
                {b.name} <span className="text-sm font-normal text-zinc-400">({b.kind})</span>
              </h2>
              <span className={`text-xs font-semibold uppercase tracking-wide rounded-full px-3 py-1 border ${BADGE[payState] || BADGE.unpaid}`}>
                {payState}
              </span>
            </div>
            <p className="text-sm text-zinc-300">
              ID <b className="text-white">{b.id}</b> · {b.city} · {b.from}{b.to && ` → ${b.to}`} · <b className="text-emerald-400">₹{Number(b.total || 0).toLocaleString()}</b> · Status: {b.status}
            </p>
            {b.razorpayPaymentId && (
              <p className="text-xs text-zinc-400">
                Payment Ref: <code className="text-zinc-200">{b.razorpayPaymentId}</code>
                {b.refundId && <> · Refund Ref: <code className="text-sky-300">{b.refundId}</code></>}
              </p>
            )}
            {!isCancelled && (
              <button onClick={() => cancel(b.id)} className="mt-1 rounded-xl text-rose-400 border border-rose-400/30 bg-rose-500/10 px-4 py-2 text-sm font-medium hover:bg-rose-500/20 cursor-pointer">
                {payState === "paid" ? "Cancel & Refund" : "Cancel booking"}
              </button>
            )}
          </article>
        );
      })}
    </div>
  );
}
