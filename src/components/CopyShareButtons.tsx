import { Check, Copy, Share } from "lucide-react";
import { useEffect, useState } from "react";

/** Copies text. Uses the clipboard where the browser offers it, and an older way where it does not. */
// eslint-disable-next-line react-refresh/only-export-components
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Not allowed here. Try the older way.
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const done = document.execCommand("copy");
    area.remove();
    return done;
  } catch {
    return false;
  }
}

type Result = "idle" | "copied" | "shared" | "failed";

/** A round icon button. Icon only, so the card stays light; the spoken name and the tooltip say what it does. */
const ICON_BUTTON =
  "inline-flex size-tap shrink-0 items-center justify-center rounded-full border border-line-strong bg-surface text-ink transition-colors hover:bg-surface-soft";

/** Settles a result back to idle after a moment, ready to use again. */
function useSettling() {
  const [state, setState] = useState<Result>("idle");
  useEffect(() => {
    if (state === "idle") return;
    const timer = window.setTimeout(() => setState("idle"), 2500);
    return () => window.clearTimeout(timer);
  }, [state]);
  return [state, setState] as const;
}

type ActionProps = {
  text: string;
  /** What is copied or shared, for the spoken label: "the question about apixaban". */
  what: string;
  /** Called once the copy or share has been tried, whether or not it went through. */
  onDone?: () => void;
  /** The guided tour's mark, when this is the thing to tap. */
  tourTarget?: { "data-tour-target"?: number };
};

const STATUS: Record<Result, string> = {
  idle: "",
  copied: "Copied",
  shared: "Shared",
  failed: "Could not copy",
};

/**
 * Copy and Share, side by side, as icons. Share opens the phone's own share
 * sheet, so the person chooses where the words go. The space itself sends
 * nothing (D6). Where there is no share sheet, as in most laptop browsers,
 * Share copies instead and says so.
 */
export function CopyShareButtons({ text, what, onDone, tourTarget }: ActionProps) {
  const [state, setState] = useSettling();

  const copy = () =>
    void copyText(text).then((done) => {
      setState(done ? "copied" : "failed");
      onDone?.();
    });

  const share = () => {
    if (typeof navigator.share !== "function") return copy();
    navigator
      .share({ text })
      .then(() => setState("shared"))
      // Closing the share sheet is not an error. Nothing to say.
      .catch(() => undefined)
      .finally(() => onDone?.());
  };

  const copied = state === "copied";
  return (
    <span className="relative inline-flex shrink-0">
      <span className="inline-flex gap-2">
        <button
          type="button"
          aria-label={copied ? `Copied ${what}` : `Copy ${what}`}
          title="Copy"
          data-copied={copied ? "true" : undefined}
          {...tourTarget}
          onClick={copy}
          className={ICON_BUTTON}
        >
          {copied ? <Check aria-hidden="true" className="size-4" strokeWidth={2} /> : <Copy aria-hidden="true" className="size-4" strokeWidth={2} />}
        </button>
        <button type="button" aria-label={`Share ${what}`} title="Share" onClick={share} className={ICON_BUTTON}>
          <Share aria-hidden="true" className="size-4" strokeWidth={2} />
        </button>
      </span>
      <span role="status" className="absolute right-0 top-full mt-1 whitespace-nowrap text-xs text-ink-muted">
        {STATUS[state]}
      </span>
    </span>
  );
}
