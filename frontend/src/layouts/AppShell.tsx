import { NavLink } from "react-router-dom";

export default function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-white">
      <aside className="fixed left-0 top-0 hidden h-screen w-64 border-r p-6 md:block">
        <h1 className="text-2xl font-bold text-brand">FLIRTY</h1>
        <nav className="mt-8 flex flex-col gap-4 text-sm">
          <NavLink to="/matching">Matching</NavLink>
          <NavLink to="/search">Search</NavLink>
          <NavLink to="/messages">Messages</NavLink>
          <NavLink to="/profile">Profile</NavLink>
          <NavLink to="/secret">Secret Dating</NavLink>
        </nav>
      </aside>
      <main className="pb-20 md:ml-64">{children}</main>
      <NavLink
        to="/matching"
        className="fixed bottom-20 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full border border-brand text-brand hover:bg-brand hover:text-white md:bottom-6"
      >
        ❤️
      </NavLink>
    </div>
  );
}
