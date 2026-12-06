import { X } from "lucide-react";
import { useCallback, useState } from "react";
import { useTour } from "../state/useTour";
import { Button } from "./Button";
import { TourHighlight } from "./TourHighlight";

/**
 * The guided tour's bar: the one thing to tap now, "Step x of 6", and Back
 * and Next. While the screen has its own thing to tap, Next stays quiet, so
 * only one button on the phone looks like the next move. When the screen has
 * nothing left to tap, Next turns black and takes the soft ring.
 * Hidden when exploring freely.
 */
export function TourBar() {
  const tour = useTour();
  const [screen, setScreen] = useState<{ target: boolean; hint: string | null }>({ target: true, hint: null });
  const onScreenTarget = useCallback(
    (target: boolean, hint: string | null) =>
      setScreen((was) => (was.target === target && was.hint === hint ? was : { target, hint })),
    [],
  );
  if (tour.step === null || !tour.current) return null;

  const hint = screen.target ? (screen.hint ?? tour.current.hint) : (tour.current.nextHint ?? tour.current.hint);

  return (
    <section aria-label="Guided tour" className="border-t border-line bg-surface-soft px-3 pb-2 pt-2">
      <TourHighlight step={tour.step} onScreenTarget={onScreenTarget} />
      <div aria-live="polite">
        <p className="text-sm text-ink">
          <span className="font-medium">Try this:</span> {hint}
        </p>
        <p className="text-xs text-ink-muted">
          Step {tour.step} of {tour.total}
          <span> · {tour.current.label}</span>
        </p>
      </div>
      <div className="mt-1.5 flex items-center gap-2 tight:flex-wrap">
        <div aria-hidden="true" className="flex min-w-0 flex-1 gap-1 tight:basis-full">
          {Array.from({ length: tour.total }, (_, index) => (
            <span
              key={index}
              className={`h-1 flex-1 rounded-full transition-colors duration-300 ${index < (tour.step ?? 0) ? "bg-ink" : "bg-ink/15"}`}
            />
          ))}
        </div>
        <Button variant="ghost" size="sm" className="min-h-tap" onClick={tour.back}>
          Back
        </Button>
        <Button
          variant={screen.target ? "secondary" : "primary"}
          size="sm"
          className="min-h-tap"
          onClick={tour.next}
          data-tour-next="true"
          data-tour-target={screen.target ? undefined : tour.step}
        >
          {tour.isLast ? "Finish tour" : "Next"}
        </Button>
        <button
          type="button"
          aria-label="End tour"
          onClick={tour.end}
          className="inline-flex size-tap shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-sunk hover:text-ink"
        >
          <X aria-hidden="true" className="size-4" strokeWidth={2} />
        </button>
      </div>
    </section>
  );
}
