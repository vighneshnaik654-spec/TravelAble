import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useApp } from "../AppContext";

const links = [
  ["/", "Home"],
  ["/destinations", "Destinations"],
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
        ? "bg-teal-50 text-teal-800 font-semibold"
        : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
    }`;

  const all = [...links, ["/accessibility", "Accessibility"], ["/favorites", "Favorites"], ["/bookings", "My bookings"]];

  return (
    <header className="bg-white/90 backdrop-blur-md border-b border-slate-200/90 shadow-xs sticky top-0 z-20">
      <nav aria-label="Main" className="max-w-6xl mx-auto flex items-center justify-between px-4 py-2.5">
        <Link to="/" className="text-xl font-extrabold tracking-tight flex items-center gap-2 shrink-0">
          <img src="/images/travelable-icon.png" alt="" className="h-9 w-9 object-contain" />
          <span className="tracking-wide text-slate-900">TRAVEL<span className="text-emerald-600">ABLE</span></span>
        </Link>
        <button
          className="md:hidden border border-slate-300 rounded-lg px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          aria-expanded={open}
          aria-controls="menu"
          onClick={() => setOpen(!open)}
        >
          {open ? "Close" : "Menu"}
        </button>
        <ul
          id="menu"
          className={(open ? "block" : "hidden") + " absolute md:static top-14 left-0 right-0 bg-white md:bg-transparent border-b md:border-0 border-slate-200 p-3 md:p-0 md:flex md:items-center md:gap-1 shadow-lg md:shadow-none"}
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
                className="block w-full md:w-auto text-left px-3.5 py-2 rounded-lg text-sm font-medium border border-slate-300 text-slate-700 hover:bg-slate-100"
                onClick={() => { logout(); setOpen(false); nav("/"); }}
              >
                Logout ({user.name})
              </button>
            ) : (
              <Link
                className="block text-center px-4 py-2 rounded-lg text-sm font-semibold bg-teal-700 text-white hover:bg-teal-800 shadow-xs"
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
