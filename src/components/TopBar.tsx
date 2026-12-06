import { Menu } from "lucide-react";
import { useEffect, useState } from "react";
import type { RefObject } from "react";
import { SpaceSwitcher } from "./SpaceSwitcher";

type TopBarProps = { onOpenMenu: () => void; menuButtonRef: RefObject<HTMLButtonElement> };

/** Set once the menu has been opened, so the nudge shows only until then. */
const NUDGE_KEY = "shs-menu-nudge-done";

function nudgeDone(): boolean {
  try {
    return window.sessionStorage.getItem(NUDGE_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * The top bar. On a phone there is no side panel, so the reason behind each
 * screen sits in the menu. Until the menu is first opened, a small note under
 * the menu button says so for a few seconds, and a dot stays on the button.
 * On a laptop the side panel shows it, so no note.
 */
export function TopBar({ onOpenMenu, menuButtonRef }: TopBarProps) {
  const [nudge, setNudge] = useState(() => !nudgeDone());
  // The note leaves on its own after a few seconds, so it never covers the screen for long. The dot stays.
  const [note, setNote] = useState(nudge);
  useEffect(() => {
    if (!note) return;
    const timer = window.setTimeout(() => setNote(false), 6000);
    return () => window.clearTimeout(timer);
  }, [note]);

  const open = () => {
    setNote(false);
    if (nudge) {
      setNudge(false);
      try {
        window.sessionStorage.setItem(NUDGE_KEY, "1");
      } catch {
        // Storage may be blocked. The note then hides for this visit only.
      }
    }
    onOpenMenu();
  };

  return (
    <header className="relative z-20 flex items-center justify-between gap-2 border-b border-line bg-surface px-2 py-1.5 tight:flex-wrap">
      <SpaceSwitcher />
      <button
        ref={menuButtonRef}
        type="button"
        aria-label="Menu"
        aria-haspopup="dialog"
        onClick={open}
        className="relative inline-flex size-tap shrink-0 items-center justify-center rounded-full transition-colors hover:bg-surface-soft tight:ml-auto"
      >
        <Menu aria-hidden="true" className="size-5" strokeWidth={1.75} />
        {nudge && (
          <span aria-hidden="true" className="absolute right-2 top-2 flex size-2.5 lap:hidden">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-60 motion-reduce:hidden" />
            <span className="relative inline-flex size-2.5 rounded-full bg-accent" />
          </span>
        )}
      </button>
      {note && (
        <button
          type="button"
          data-menu-nudge
          onClick={open}
          className="absolute right-2 top-full mt-1.5 animate-sheet-fade rounded-xl bg-ink px-3 py-2 text-left text-xs text-white shadow-pop lap:hidden"
        >
          <span aria-hidden="true" className="absolute -top-1 right-4 size-2.5 rotate-45 bg-ink" />
          <span className="relative">Why this screen? It's in the menu.</span>
        </button>
      )}
    </header>
  );
}
