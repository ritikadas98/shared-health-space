import { FolderOpen, House, Link2, MessageCircle, UsersRound } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { NavLink } from "react-router-dom";

type Tab = { to: string; label: string; icon: LucideIcon; isNew?: boolean };

// Home, Chats, Records and Accounts mirror the Health tabs. People is ours.
const TABS: Tab[] = [
  { to: "/home", label: "Home", icon: House },
  { to: "/chats", label: "Chats", icon: MessageCircle },
  { to: "/records", label: "Records", icon: FolderOpen },
  { to: "/accounts", label: "Accounts", icon: Link2 },
  { to: "/people", label: "People", icon: UsersRound, isNew: true },
];

export function TabBar() {
  return (
    <nav aria-label="Main" className="border-t border-line bg-surface">
      <ul className="grid grid-cols-5 px-1 tight:grid-cols-[repeat(auto-fit,minmax(3.5rem,1fr))]">
        {TABS.map((tab) => (
          <li key={tab.to}>
            <NavLink
              to={tab.to}
              className="group relative flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl text-xs text-ink-muted -outline-offset-2 aria-[current=page]:font-medium aria-[current=page]:text-ink"
            >
              <span className="relative flex h-7 w-12 items-center justify-center rounded-full transition-colors group-hover:bg-surface-soft group-aria-[current=page]:bg-surface-sunk">
                <tab.icon aria-hidden="true" className="size-5" strokeWidth={1.75} />
                {tab.isNew && (
                  <span
                    aria-hidden="true"
                    className="absolute -right-3 -top-1.5 rounded-full bg-accent px-1.5 text-2xs font-medium text-white ring-2 ring-surface"
                  >
                    New
                  </span>
                )}
              </span>
              <span>
                {tab.label}
                {tab.isNew && <span className="sr-only">, new</span>}
              </span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
