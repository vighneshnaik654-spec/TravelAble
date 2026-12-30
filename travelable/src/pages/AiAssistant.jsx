import { useState } from "react";
import { Link } from "react-router-dom";
import { api, useFetch } from "../api";
import { useApp } from "../AppContext";
import { FEATURES } from "../utils/accessibilityUtils";

const STARTERS = [
  "Plan a 3-day wheelchair-accessible trip to Jaipur with rest breaks",
  "Suggest peaceful hill stations in Kerala with accessible stays",
  "Best senior-friendly heritage weekend in Mysuru",
  "Accessible beaches in Goa with step-free promenade and nearby dining"
];

export default function AiAssistant() {
  const { prefs } = useApp();
  const { data: config } = useFetch("/ai/config");
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [interactionId, setInteractionId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const enabled = Boolean(config?.enabled);

  const send = async (textOverride) => {
    const prompt = (textOverride ?? input).trim();
    if (!prompt || loading) return;
    setError("");
    setInput("");
    setMessages((prev) => [...prev, { role: "user", text: prompt }]);
    setLoading(true);
    try {
      const res = await api("/ai/chat", {
        method: "POST",
        body: {
          message: prompt,
          previousInteractionId: interactionId,
          prefs
        }
      });
      setInteractionId(res.interactionId || null);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: res.reply, suggestions: res.suggestions || [] }
      ]);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const resetChat = () => {
    setMessages([]);
    setInteractionId(null);
    setError("");
  };

  return (
    <section className="max-w-4xl mx-auto p-4 md:py-8 space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h1 className="text-3xl font-extrabold text-white tracking-tight">AI Trip Planner</h1>
            <span className={`text-xs font-semibold rounded-full px-3 py-1 border ${
              enabled
                ? "bg-emerald-500/10 text-emerald-300 border-emerald-400/25"
                : "bg-amber-500/10 text-amber-300 border-amber-400/25"
            }`}>
              {enabled ? `Gemini · ${config.model}` : "Gemini API key not set"}
            </span>
          </div>
          <p className="text-sm text-zinc-400">
            Ask for accessible India itineraries, mobility tips, and destination ideas grounded in our 10,050-place database.
          </p>
        </div>
        {messages.length > 0 && (
          <button
            onClick={resetChat}
            className="rounded-xl border border-white/15 bg-white/5 text-zinc-200 px-4 py-2 text-sm font-medium hover:bg-white/10 cursor-pointer"
          >
            New chat
          </button>
        )}
      </header>

      {prefs.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-300 bg-zinc-900/60 border border-white/10 rounded-xl px-3.5 py-2.5">
          <span className="text-zinc-400 font-medium mr-1">Personalising for your needs:</span>
          {prefs.map((p) => (
            <span key={p} className="rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-400/20 px-2.5 py-0.5">
              ✓ {FEATURES[p] || p}
            </span>
          ))}
        </div>
      )}

      {!enabled && config && (
        <p className="text-sm bg-amber-500/10 border border-amber-400/25 text-amber-200 p-4 rounded-2xl">
          Add <code>GEMINI_API_KEY</code> to <code>server/.env</code> (or Render Environment Variables) and restart the server to activate Gemini AI chat. You can get an API key from{" "}
          <a className="underline text-sky-300" target="_blank" rel="noreferrer" href="https://aistudio.google.com/apikey">
            Google AI Studio
          </a>.
        </p>
      )}

      <div className="bg-zinc-900/75 backdrop-blur-xl border border-white/10 rounded-2xl p-4 md:p-6 shadow-2xl shadow-black/40 space-y-4 min-h-96 flex flex-col">
        {messages.length === 0 ? (
          <div className="my-auto space-y-4 py-6">
            <p className="text-center text-zinc-400 text-sm">Try asking TravelAble AI:</p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {STARTERS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={!enabled || loading}
                  onClick={() => send(q)}
                  className="text-left text-sm text-zinc-200 bg-zinc-950/60 border border-white/10 rounded-xl p-3.5 hover:border-emerald-400/40 hover:bg-zinc-900/90 disabled:opacity-50 cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4 flex-1">
            {messages.map((m, idx) => (
              <div key={idx} className={`flex flex-col gap-2 ${m.role === "user" ? "items-end" : "items-start"}`}>
                <div
                  className={`max-w-2xl rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === "user"
                      ? "bg-linear-to-r from-sky-500 to-emerald-500 text-zinc-950 font-medium"
                      : "bg-zinc-950/70 border border-white/10 text-zinc-200"
                  }`}
                >
                  {m.text}
                </div>
                {m.suggestions?.length > 0 && (
                  <div className="flex flex-wrap gap-2 max-w-2xl">
                    {m.suggestions.map((d) => (
                      <Link
                        key={d.id}
                        to={`/destination/${d.id}`}
                        className="text-xs rounded-xl bg-sky-500/10 text-sky-300 border border-sky-400/20 px-3 py-1.5 hover:bg-sky-500/20"
                      >
                        🏞️ {d.name}{d.city ? ` · ${d.city}` : ""} →
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {loading && <p role="status" className="text-sm text-emerald-400">TravelAble AI is planning…</p>}
          </div>
        )}

        {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}

        <form
          onSubmit={(e) => { e.preventDefault(); send(); }}
          className="flex gap-2 pt-3 border-t border-white/10"
        >
          <label className="sr-only" htmlFor="ai-prompt">Ask TravelAble AI</label>
          <input
            id="ai-prompt"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about destinations, itineraries, accessibility tips…"
            disabled={loading}
            className="min-w-0 flex-1 rounded-xl border p-3"
          />
          <button
            type="submit"
            disabled={!enabled || loading || !input.trim()}
            className="rounded-xl bg-linear-to-r from-sky-500 to-emerald-500 text-zinc-950 px-6 py-3 font-bold hover:brightness-110 disabled:opacity-45 cursor-pointer"
          >
            Send
          </button>
        </form>
      </div>
    </section>
  );
}
