import { ThumbsDown, ThumbsUp } from "lucide-react";

type FeedbackButtonsProps = {
  /** What was already given, if anything. */
  value?: "good" | "bad";
  onGood: () => void;
  /** Later this opens "What was wrong?". */
  onBad: () => void;
};

const BUTTON =
  "inline-flex size-9 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-sunk hover:text-ink aria-pressed:bg-surface-sunk aria-pressed:text-ink";

/** Good and bad response buttons (D35). */
export function FeedbackButtons({ value, onGood, onBad }: FeedbackButtonsProps) {
  return (
    <div role="group" aria-label="Rate this response" className="inline-flex items-center gap-1">
      <button type="button" aria-label="Good response" aria-pressed={value === "good"} onClick={onGood} className={BUTTON}>
        <ThumbsUp aria-hidden="true" className="size-4" strokeWidth={2} fill={value === "good" ? "currentColor" : "none"} />
      </button>
      <button type="button" aria-label="Bad response" aria-pressed={value === "bad"} onClick={onBad} className={BUTTON}>
        <ThumbsDown aria-hidden="true" className="size-4" strokeWidth={2} fill={value === "bad" ? "currentColor" : "none"} />
      </button>
    </div>
  );
}
