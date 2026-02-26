import { NavLink } from "react-router-dom";

const links = [
  { to: "/search", label: "Search" },
  { to: "/messages", label: "Messages" },
  { to: "/profile", label: "Profile" },
  { to: "/secret", label: "Secret Dating" },
];

export default function BottomNav() {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 border-t bg-white/95 p-2 md:hidden">
      <ul className="grid grid-cols-4 gap-2 text-center text-xs">
        {links.map((l) => (
          <li key={l.to}>
            <NavLink className={({ isActive }) => (isActive ? "text-brand font-semibold" : "text-zinc-500")} to={l.to}>
              {l.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
