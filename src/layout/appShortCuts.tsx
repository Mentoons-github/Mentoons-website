import { NavLink } from "react-router-dom";

// Change "to" so each one matches your router
const apps = [
  { label: "Quiz", to: "/quiz", icon: "quiz", tint: "bg-violet-50" },
  {
    label: "Workshops",
    to: "/mentoons-workshops",
    icon: "workshop",
    tint: "bg-amber-50",
  },
  {
    label: "Shop",
    to: "/products",
    icon: "shopping",
    tint: "bg-orange-50",
  },
  { label: "Comics", to: "/comics", icon: "comics", tint: "bg-rose-50" },
  { label: "Games", to: "/adda/game-lobby", icon: "games", tint: "bg-sky-50" },
  {
    label: "Podcast",
    to: "/mentoons-podcast",
    icon: "podcast",
    tint: "bg-fuchsia-50",
  },
];

const AppShortcuts = () => (
  <nav aria-label="Mentoons apps" className="w-full bg-white md:hidden">
    <ul className="flex w-full gap-2 px-2 py-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {apps.map(({ label, to, icon, tint }) => (
        <li key={label} className="flex-1 min-w-fit">
          <NavLink
            to={to}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 transition-transform active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-600 ${tint} ${
                isActive ? "ring-2 ring-violet-600 ring-inset" : ""
              }`
            }
          >
            <img
              src={`/app-icons/${icon}.webp`}
              alt=""
              width={36}
              height={36}
              className="w-8 h-8"
            />
            <span className="text-[11px] font-semibold text-gray-900">
              {label}
            </span>
          </NavLink>
        </li>
      ))}
    </ul>
  </nav>
);

export default AppShortcuts;
