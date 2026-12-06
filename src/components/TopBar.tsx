import { Menu } from "lucide-react";
import type { RefObject } from "react";
import { SpaceSwitcher } from "./SpaceSwitcher";

type TopBarProps = { onOpenMenu: () => void; menuButtonRef: RefObject<HTMLButtonElement> };

export function TopBar({ onOpenMenu, menuButtonRef }: TopBarProps) {
  return (
    <header className="flex items-center justify-between gap-2 border-b border-line bg-surface px-2 py-1.5">
      <SpaceSwitcher />
      <button
        ref={menuButtonRef}
        type="button"
        aria-label="Menu"
        aria-haspopup="dialog"
        onClick={onOpenMenu}
        className="inline-flex size-tap shrink-0 items-center justify-center rounded-full transition-colors hover:bg-surface-soft"
      >
        <Menu aria-hidden="true" className="size-5" strokeWidth={1.75} />
      </button>
    </header>
  );
}
