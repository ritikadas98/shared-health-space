import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import { useEffect, useId, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { DECISIONS, decisionName } from "../content/decisions";
import { explainFor } from "../content/explain";
import type { ExplainEntry } from "../content/explain";
import { useStory } from "../state/story";
import { StoryControls } from "./StoryControls";
import { Switch } from "./Switch";

/** One sentence on the screen, then a tag per decision. A tag opens one line on why. */
export function ExplainCard({ entry }: { entry: ExplainEntry }) {
  const [open, setOpen] = useState<string | null>(null);
  const id = useId();
  const titleId = `${id}-title`;
  const reasonId = `${id}-reason`;
  const reason = open ? DECISIONS[open] : undefined;
  return (
    <section aria-labelledby={titleId} className="rounded-card border border-line bg-surface p-4">
      <h2 id={titleId} className="text-lg font-medium">
        {entry.title}
      </h2>
      <p className="mt-1.5 text-sm text-ink">{entry.text}</p>
      {entry.decisions.length > 0 && (
        <ul aria-label="Decisions behind this screen" className="mt-3 flex flex-wrap gap-x-1.5 gap-y-2">
          {entry.decisions.map((decision) => (
            <li key={decision}>
              <button
                type="button"
                aria-expanded={open === decision}
                aria-controls={reasonId}
                onClick={() => setOpen(open === decision ? null : decision)}
                className={`inline-flex min-h-7 items-center rounded-full border px-2.5 text-xs font-medium transition-colors ${
                  open === decision
                    ? "border-ink bg-ink text-white"
                    : "border-line-strong bg-surface text-ink hover:bg-surface-soft"
                }`}
              >
                <span className="sr-only">Why: </span>
                {decisionName(decision)}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p id={reasonId} aria-live="polite" className={reason ? "mt-2.5 rounded-xl bg-surface-soft px-3 py-2 text-sm text-ink" : "sr-only"}>
        {reason}
      </p>
    </section>
  );
}

/**
 * The reviewer's side panel, on laptops only, to the right of the phone.
 * With explain mode on, it is as tall as the phone: one sentence on the
 * current screen and its decision tags, then the story controls. With it
 * off, it shrinks to a slim strip of controls, so the phone takes the stage.
 */
/** The panel's two sizes. Full is as tall as the phone frame (844 + 16). */
const FULL = { width: 384, height: 860 };
const SLIM_WIDTH = 224;

export function ExplainPanel() {
  const { state, actions } = useStory();
  const { pathname } = useLocation();
  const entry = explainFor(pathname);
  const reduceMotion = useReducedMotion();
  const on = state.explainMode;
  // The slim strip's height, measured, so both directions animate between two
  // numbers. "auto" cannot be tweened from reliably. 263 is its height today.
  const slimRef = useRef<HTMLDivElement>(null);
  const [slimHeight, setSlimHeight] = useState(263);
  useEffect(() => {
    const element = slimRef.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setSlimHeight(Math.ceil(element.getBoundingClientRect().height) + 2));
    observer.observe(element);
    return () => observer.disconnect();
  }, [on]);

  // One panel that changes size, so switching explain mode is a short, smooth
  // change and not a jump. The phone beside it glides as the pair re-centres.
  // Its contents cross-fade. With reduced motion, it changes at once.
  const resize = reduceMotion ? { duration: 0 } : { duration: 0.32, ease: [0.4, 0, 0.2, 1] as const };
  const fade = reduceMotion ? { duration: 0 } : { duration: 0.16, ease: "easeOut" as const };

  return (
    <m.aside
      aria-label="For reviewers"
      initial={false}
      animate={on ? FULL : { width: SLIM_WIDTH, height: slimHeight }}
      transition={resize}
      className="relative hidden max-h-[calc(100dvh-3rem)] min-w-0 shrink flex-col overflow-y-auto overflow-x-hidden rounded-[28px] border border-line bg-surface-soft lap:flex"
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {on ? (
          <m.div key="full" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={fade} className="flex-1 space-y-5 p-6">
            <div>
              <p className="text-sm font-medium text-ink-muted">For reviewers</p>
              <div className="mt-3">
                <Switch label="Explain mode" hint="The reason behind each screen" checked onChange={actions.setExplainMode} />
              </div>
            </div>
            {/* A new screen starts with every tag closed. */}
            <ExplainCard key={pathname} entry={entry} />
            <StoryControls />
          </m.div>
        ) : (
          <m.div ref={slimRef} key="slim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={fade} className="flex flex-col gap-4 p-4">
            <StoryControls compact />
            <div className="border-t border-line pt-3">
              <Switch label="Explain mode" checked={false} onChange={actions.setExplainMode} />
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </m.aside>
  );
}
