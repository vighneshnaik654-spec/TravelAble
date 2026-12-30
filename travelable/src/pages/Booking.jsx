import { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { api, useFetch } from "../api";
import { useApp } from "../AppContext";

const KIND = { hotel: "hotels", vehicle: "vehicles", guide: "guides" };

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function Booking() {
  const { kind, id } = useParams();
  const nav = useNavigate();
  const { user } = useApp();
  const { data: x } = useFetch(`/${KIND[kind]}/${id}`);
  const { data: payConfig } = useFetch("/payments/config");

  const [f, setF] = useState({ from: "", to: "", guests: 1, guestName: user?.name || "", notes: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  if (!user) return <p className="p-8 text-zinc-300">Please <Link className="underline text-emerald-400" to="/login">log in</Link> to book.</p>;
  if (!x) return <p role="status" className="p-8 text-zinc-400">Loading…</p>;

  const days = f.from && f.to ? Math.max(1, Math.round((new Date(f.to) - new Date(f.from)) / 864e5)) : 1;
  const sub = x.price * days;
  const tax = kind === "hotel" ? Math.round(sub * 0.12) : 0;
  const total = sub + tax;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const razorpayEnabled = Boolean(payConfig?.enabled);

  const handleRazorpayPay = async (e) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      const loaded = await loadRazorpayScript();
      if (!loaded) throw new Error("Could not load Razorpay Checkout script. Check your internet connection.");

      const order = await api("/payments/create-order", {
        method: "POST",
        body: { kind, itemId: id, ...f }
      });

      const options = {
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "TravelAble",
        description: `${order.itemName} (${bookingLabel(kind, days)})`,
        order_id: order.orderId,
        prefill: {
          name: f.guestName || user.name || "",
          email: user.email || ""
        },
        theme: { color: "#10b981" },
        handler: async (response) => {
          try {
            await api("/payments/verify", {
              method: "POST",
              body: {
                bookingId: order.bookingId,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature
              }
            });
            nav("/bookings");
          } catch (verifyErr) {
            setErr(verifyErr.message || "Payment verification failed");
            setBusy(false);
          }
        },
        modal: {
          ondismiss: () => {
            setErr("Payment cancelled before completion. You can try again anytime.");
            setBusy(false);
          }
        }
      };

      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", (resp) => {
        setErr(resp?.error?.description || "Payment failed. Please try again.");
        setBusy(false);
      });
      rzp.open();
    } catch (er) {
      setErr(er.message);
      setBusy(false);
    }
  };

  const handleMockBooking = async () => {
    setErr("");
    if (!f.from || !f.guestName) {
      setErr("Please enter a start date and your name first.");
      return;
    }
    setBusy(true);
    try {
      await api("/bookings", {
        method: "POST",
        body: { kind, itemId: id, name: x.name, city: x.city, ...f, total }
      });
      nav("/bookings");
    } catch (er) {
      setErr(er.message);
      setBusy(false);
    }
  };

  const inp = "mt-1.5 w-full border rounded-xl p-3";

  return (
    <form onSubmit={handleRazorpayPay} className="max-w-xl mx-auto my-6 bg-zinc-900/75 backdrop-blur-xl border border-white/10 rounded-2xl p-6 shadow-2xl shadow-black/40 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-white">Book: {x.name}</h1>
        <span className={`text-xs font-semibold rounded-full px-3 py-1 border ${
          razorpayEnabled
            ? "bg-emerald-500/10 text-emerald-300 border-emerald-400/25"
            : "bg-amber-500/10 text-amber-300 border-amber-400/25"
        }`}>
          {razorpayEnabled ? `Razorpay (${payConfig.mode === "live" ? "Live" : "Test Mode"})` : "Razorpay keys not set"}
        </span>
      </div>

      {!razorpayEnabled && (
        <p className="text-sm bg-amber-500/10 border border-amber-400/25 text-amber-200 p-3.5 rounded-xl">
          To enable Razorpay checkout (UPI, cards, netbanking), add <code>RAZORPAY_KEY_ID</code> and <code>RAZORPAY_KEY_SECRET</code> to <code>server/.env</code> (or Render env vars) and restart the server.
        </p>
      )}

      <label className="block text-sm font-medium text-zinc-300">Start date<input required type="date" className={inp} value={f.from} onChange={set("from")} /></label>
      <label className="block text-sm font-medium text-zinc-300">End date<input type="date" className={inp} min={f.from} value={f.to} onChange={set("to")} /></label>
      <label className="block text-sm font-medium text-zinc-300">{kind === "hotel" ? "Guests" : "Passengers"}<input type="number" min="1" className={inp} value={f.guests} onChange={set("guests")} /></label>
      <label className="block text-sm font-medium text-zinc-300">Your name<input required className={inp} value={f.guestName} onChange={set("guestName")} /></label>
      <label className="block text-sm font-medium text-zinc-300">Accessibility requirements<textarea className={inp} value={f.notes} onChange={set("notes")} /></label>

      <div className="rounded-xl bg-zinc-950/60 border border-white/10 p-4 space-y-1 text-sm">
        <div className="flex justify-between text-zinc-400">
          <span>₹{x.price.toLocaleString()} × {days} {days === 1 ? "day" : "days"}</span>
          <span>₹{sub.toLocaleString()}</span>
        </div>
        {tax > 0 && (
          <div className="flex justify-between text-zinc-400">
            <span>GST (12%)</span>
            <span>₹{tax.toLocaleString()}</span>
          </div>
        )}
        <div className="flex justify-between text-base font-bold text-white pt-2 border-t border-white/10">
          <span>Total payable</span>
          <span className="text-emerald-400">₹{total.toLocaleString()} INR</span>
        </div>
      </div>

      {err && <p role="alert" className="text-sm text-rose-400">{err}</p>}

      <button
        type="submit"
        disabled={busy || !razorpayEnabled}
        className="w-full rounded-xl bg-linear-to-r from-sky-500 to-emerald-500 text-zinc-950 py-3.5 font-bold hover:brightness-110 disabled:opacity-45 cursor-pointer"
      >
        {busy ? "Processing…" : `Pay ₹${total.toLocaleString()} with Razorpay`}
      </button>

      {!razorpayEnabled && (
        <button
          type="button"
          disabled={busy}
          onClick={handleMockBooking}
          className="w-full rounded-xl border border-white/15 bg-white/5 text-zinc-200 py-3 text-sm font-medium hover:bg-white/10 cursor-pointer"
        >
          Save as unpaid mock booking
        </button>
      )}
    </form>
  );
}

function bookingLabel(kind, days) {
  return `${kind} · ${days} ${days === 1 ? "day" : "days"}`;
}
