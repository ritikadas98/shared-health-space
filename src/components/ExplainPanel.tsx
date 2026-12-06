import { useState } from "react";
import { useLocation } from "react-router-dom";
import { DECISIONS, decisionName } from "../content/decisions";
import { explainFor } from "../content/explain";
import type { ExplainEntry } from "../content/explain";
import { useStory } from "../state/story";
import { StoryControls } from "./StoryControls";
import { Switch } from "./Switch";

/** One sentence on the screen, then a tag per decision. A tag opens one line on why. */
function ExplainCard({ entry }: { entry: ExplainEntry }) {
  const [open, setOpen] = useState<string | null>(null);
  const reason = open ? DECISIONS[open] : undefined;
  return (
    <section aria-labelledby="explain-title" className="rounded-card border border-line bg-surface p-4">
      <h2 id="explain-title" className="text-lg font-medium">
        {entry.title}
      </h2>
      <p className="mt-1.5 text-sm text-ink">{entry.text}</p>
      {entry.decisions.length > 0 && (
        <ul aria-label="Decisions behind this screen" className="mt-3 flex flex-wrap gap-1.5">
          {entry.decisions.map((decision) => (
            <li key={decision}>
              <button
                type="button"
                aria-expanded={open === decision}
                aria-controls="explain-reason"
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
      <p id="explain-reason" aria-live="polite" className={reason ? "mt-2.5 rounded-xl bg-surface-soft px-3 py-2 text-sm text-ink" : "sr-only"}>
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
export function ExplainPanel() {
  const { state, actions } = useStory();
  const { pathname } = useLocation();
  const entry = explainFor(pathname);

  if (!state.explainMode) {
    return (
      <aside
        aria-label="For reviewers"
        className="hidden w-56 min-w-0 shrink flex-col gap-4 rounded-[28px] border border-line bg-surface-soft p-4 lap:flex"
      >
        <StoryControls compact />
        <div className="border-t border-line pt-3">
          <Switch label="Explain mode" checked={false} onChange={actions.setExplainMode} />
        </div>
      </aside>
    );
  }

  return (
    <aside
      aria-label="For reviewers"
      className="hidden h-[calc(theme(spacing.phone-h)+16px)] max-h-[calc(100dvh-3rem)] w-96 min-w-0 shrink flex-col overflow-y-auto rounded-[28px] border border-line bg-surface-soft lap:flex"
    >
      <div className="flex-1 space-y-5 p-6">
        <div>
          <p className="text-sm font-medium text-ink-muted">For reviewers</p>
          <div className="mt-3">
            <Switch label="Explain mode" hint="Why each screen is built this way" checked onChange={actions.setExplainMode} />
          </div>
        </div>
        {/* A new screen starts with every tag closed. */}
        <ExplainCard key={pathname} entry={entry} />
        <StoryControls />
      </div>
    </aside>
  );
}
