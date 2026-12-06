import { useEffect } from "react";

type TourHighlightProps = {
  /** The tour step, or null when exploring freely. */
  step: number | null;
  /**
   * Told whether the screen has its own thing to tap for this step, and the
   * hint that thing carries. With nothing on the screen, the tour bar points at Next.
   */
  onScreenTarget: (found: boolean, hint: string | null) => void;
};

/**
 * Finds the one element the current tour step points at. A screen marks it
 * with data-tour-target, set to the step's number. The soft ring itself is
 * drawn in CSS. This brings the element into view and reports whether there
 * is one. It draws nothing.
 */
export function TourHighlight({ step, onScreenTarget }: TourHighlightProps) {
  useEffect(() => {
    if (step === null) return;
    let shown: Element | null = null;
    const look = () => {
      // Anywhere in the app but the tour bar itself: a screen, or a sheet a screen opened.
      const target = document.querySelector(`[data-tour-target="${step}"]:not([data-tour-next])`);
      onScreenTarget(target !== null, target?.getAttribute("data-tour-hint") ?? null);
      if (target && target !== shown) {
        const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? true;
        target.scrollIntoView?.({ block: "nearest", behavior: still ? "auto" : "smooth" });
      }
      shown = target;
    };
    look();
    const observer = new MutationObserver(look);
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-tour-target", "data-tour-hint"] });
    return () => observer.disconnect();
  }, [step, onScreenTarget]);

  return null;
}
