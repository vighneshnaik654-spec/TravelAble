import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useApp } from "../AppContext";

export default function Auth({ mode }) {
  const reg = mode === "register", { authenticate } = useApp(), nav = useNavigate();
  const [f, setF] = useState({ name: "", email: "", password: "" }), [err, setErr] = useState("");
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => { e.preventDefault(); try { await authenticate(reg ? "/auth/register" : "/auth/login", f); nav("/"); } catch (er) { setErr(er.message); } };
  const inp = "mt-1.5 w-full border rounded-xl p-3";
  return (
    <form onSubmit={submit} className="max-w-sm mx-auto my-10 bg-zinc-900/75 backdrop-blur-xl border border-white/10 rounded-2xl p-6 shadow-2xl shadow-black/40 space-y-4">
      <h1 className="text-2xl font-bold text-white">{reg ? "Create account" : "Log in"}</h1>
      {reg && <label className="block text-sm font-medium text-zinc-300">Name<input required className={inp} value={f.name} onChange={set("name")} /></label>}
      <label className="block text-sm font-medium text-zinc-300">Email<input required type="email" className={inp} value={f.email} onChange={set("email")} /></label>
      <label className="block text-sm font-medium text-zinc-300">Password<input required type="password" minLength="6" className={inp} value={f.password} onChange={set("password")} /></label>
      {err && <p role="alert" className="text-sm text-rose-400">{err}</p>}
      <button className="w-full rounded-xl bg-linear-to-r from-sky-500 to-emerald-500 text-zinc-950 py-3 font-bold hover:brightness-110 cursor-pointer">
        {reg ? "Register" : "Log in"}
      </button>
      <p className="text-sm text-zinc-400">
        {reg
          ? <>Have an account? <Link className="underline text-sky-400 hover:text-emerald-300" to="/login">Log in</Link></>
          : <>New here? <Link className="underline text-sky-400 hover:text-emerald-300" to="/register">Register</Link></>}
      </p>
    </form>
  );
}
