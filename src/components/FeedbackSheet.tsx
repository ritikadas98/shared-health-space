import { useId, useRef, useState } from "react";
import { FEEDBACK_REASONS, THANKS } from "../content/words";
import type { FeedbackDetail } from "../state/storyReducer";
import { useStory } from "../state/story";
import { Button } from "./Button";
import { FeedbackButtons } from "./FeedbackButtons";
import { Sheet } from "./Sheet";

// Good and bad response, with "What was wrong?" behind the bad one.
// Nothing is sent anywhere: the answer stays in the story state for the
// session, and no rating changes anything in the space.

type FeedbackSheetProps = {
  onSend: (detail: FeedbackDetail) => void;
  /** Closing without sending records nothing. */
  onClose: () => void;
};

/** One optional choice and an optional note. Send works with neither. */
export function FeedbackSheet({ onSend, onClose }: FeedbackSheetProps) {
  const group = useId();
  const noteId = useId();
  const [reason, setReason] = useState<string | null>(null);
  const [note, setNote] = useState("");

  return (
    <Sheet title="What was wrong?" onClose={onClose}>
      <fieldset className="mt-3">
        <legend className="sr-only">What was wrong</legend>
        <div className="space-y-2">
          {FEEDBACK_REASONS.map((option) => (
            <label key={option} className="group block cursor-pointer">
              <input
                type="radio"
                name={group}
                value={option}
                checked={reason === option}
                onChange={() => setReason(option)}
                className="peer sr-only"
              />
              <span className="flex min-h-tap items-center gap-3 rounded-xl border border-line px-3 py-2.5 transition-colors hover:border-line-strong peer-checked:border-ink peer-checked:shadow-[inset_0_0_0_1px_theme(colors.ink.DEFAULT)] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink">
                <span
                  aria-hidden="true"
                  className="inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-line-strong group-has-[:checked]:border-ink"
                >
                  <span className="size-2.5 rounded-full bg-ink opacity-0 group-has-[:checked]:opacity-100" />
                </span>
                <span className="min-w-0 font-medium">{option}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <label htmlFor={noteId} className="mt-4 block text-sm font-medium text-ink-muted">
        Anything to add? (optional)
      </label>
      <textarea
        id={noteId}
        rows={2}
        value={note}
        onChange={(event) => setNote(event.target.value)}
        className="mt-1.5 block w-full resize-none rounded-xl border border-line-strong bg-surface px-3 py-2 text-base text-ink"
      />

      <div className="mt-5 flex flex-col gap-2">
        <Button onClick={() => onSend({ reason, note: note.trim() })}>Send</Button>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </Sheet>
  );
}

type FeedbackProps = {
  /** The id the rating is stored under, such as "summary". */
  id: string;
  /** The question beside the buttons, until a response is given. */
  prompt?: string;
};

/** The line every AI-written answer ends on: a question, the two buttons, and the thank-you. */
export function Feedback({ id, prompt = "How was this?" }: FeedbackProps) {
  const { state, actions } = useStory();
  const [asking, setAsking] = useState(false);
  const rowRef = useRef<HTMLDivElement>(null);
  const value = state.feedback[id];

  const close = () => {
    setAsking(false);
    // Back to the button that opened the sheet.
    rowRef.current?.querySelector<HTMLElement>('[aria-label="Bad response"]')?.focus();
  };

  return (
    <div ref={rowRef} className="flex flex-wrap items-center justify-between gap-x-3 px-1">
      <p className="min-w-0 text-sm text-ink-muted" aria-live="polite">
        {value ? THANKS : prompt}
      </p>
      <FeedbackButtons value={value} onGood={() => actions.giveFeedback(id, "good")} onBad={() => setAsking(true)} />
      {asking && (
        <FeedbackSheet
          onClose={close}
          onSend={(detail) => {
            actions.giveFeedback(id, "bad", detail);
            close();
          }}
        />
      )}
    </div>
  );
}
