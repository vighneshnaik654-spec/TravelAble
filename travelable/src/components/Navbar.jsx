import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useApp } from "../AppContext";

const links = [
  ["/", "Home"],
  ["/destinations", "Destinations"],
  ["/ai-assistant", "AI Planner"],
  ["/hotels", "Hotels"],
  ["/hotel-reviews", "Hotel reviews"],
  ["/vehicles", "Vehicles"],
  ["/transport", "Transport"],
  ["/guides", "Guides"]
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { user, logout } = useApp();
  const nav = useNavigate();

  const navClass = ({ isActive }) =>
    `block px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? "bg-white/10 text-white border border-white/10 shadow-xs"
        : "text-zinc-400 hover:text-white hover:bg-white/5"
    }`;

  const all = [...links, ["/accessibility", "Accessibility"], ["/favorites", "Favorites"], ["/bookings", "My bookings"]];

  return (
    <header className="bg-zinc-950/75 backdrop-blur-xl border-b border-white/10 sticky top-0 z-20">
      <nav aria-label="Main" className="max-w-6xl mx-auto flex items-center justify-between px-4 py-2.5">
        <Link to="/" className="text-xl font-extrabold tracking-tight flex items-center gap-2.5 shrink-0">
          <img src="/images/travelable-icon.png" alt="" className="h-9 w-9 object-contain drop-shadow-[0_0_12px_rgba(16,185,129,0.35)]" />
          <span className="tracking-wide text-white">TRAVEL<span className="text-emerald-400">ABLE</span></span>
        </Link>
        <button
          className="md:hidden border border-white/15 rounded-lg px-3.5 py-2 text-sm font-medium text-zinc-200 hover:bg-white/10"
          aria-expanded={open}
          aria-controls="menu"
          onClick={() => setOpen(!open)}
        >
          {open ? "Close" : "Menu"}
        </button>
        <ul
          id="menu"
          className={(open ? "block" : "hidden") + " absolute md:static top-14 left-0 right-0 bg-zinc-950/95 md:bg-transparent backdrop-blur-xl md:backdrop-blur-none border-b md:border-0 border-white/10 p-3 md:p-0 md:flex md:items-center md:gap-1 shadow-2xl md:shadow-none"}
        >
          {all.map(([to, label]) => (
            <li key={to}>
              <NavLink end={to === "/"} className={navClass} to={to} onClick={() => setOpen(false)}>
                {label}
              </NavLink>
            </li>
          ))}
          <li className="md:ml-2 mt-2 md:mt-0">
            {user ? (
              <button
                className="block w-full md:w-auto text-left px-3.5 py-2 rounded-lg text-sm font-medium border border-white/15 text-zinc-200 hover:bg-white/10 cursor-pointer"
                onClick={() => { logout(); setOpen(false); nav("/"); }}
              >
                Logout ({user.name})
              </button>
            ) : (
              <Link
                className="block text-center px-4 py-2 rounded-lg text-sm font-semibold bg-white text-zinc-950 hover:bg-zinc-200 shadow-xs"
                to="/login"
                onClick={() => setOpen(false)}
              >
                Login
              </Link>
            )}
          </li>
        </ul>
      </nav>
    </header>
  );
}
