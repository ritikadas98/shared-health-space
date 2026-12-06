import { ChevronLeft, ChevronRight, FileText } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { sourcePath } from "../components/Chips";
import { CopyShareButtons } from "../components/CopyShareButtons";
import { CoverageLine } from "../components/CoverageLine";
import { FeedbackButtons } from "../components/FeedbackButtons";
import { PrivateNotes } from "../components/PrivateNotes";
import { SPACE_OWNER_ID, getPerson } from "../data/people";
import { buildDisagreements } from "../lib/disagree";
import type { Disagreement, MismatchSide } from "../lib/disagree";
import { formatDate } from "../lib/format";
import { HEADER_PASSAGE_ID } from "../lib/summary";
import { useStory, useView } from "../state/story";
import { useInOwnSpace } from "../state/useInOwnSpace";
import { useTour } from "../state/useTour";
import { OwnSpace } from "./Placeholders";

// Screen 10: questions for the next visit, one for each place two papers say
// different things. Each card leads with one short question for the doctor or
// pharmacist, with the two papers under it as one-line proof (D11, D18, D29).
// Copy gives the full question, naming both papers. The heading leads with what to do, not with what differs (D36). The cards come from the view's mismatches, which
// come from the fixed rules. This file only lays them out. No severity, no
// ranking, no advice.

const FEEDBACK_ID = "disagree";

const TITLE = "Questions for the next visit";

/** The guided tour's step here: copy a question. */
const TOUR_STEP = 5;

/**
 * One paper's side, as a single row of proof: what the paper says, which
 * paper it is, and a tap to the whole paper at that line. The teal icon is
 * the same mark as a source chip: this row is the page behind the question.
 */
function ProofRow({ side, medicine }: { side: MismatchSide; medicine: string }) {
  const navigate = useNavigate();
  const { paper, differsPassageId, notListed, says } = side;
  const source = { paperId: paper.id, passageId: differsPassageId ?? HEADER_PASSAGE_ID };
  return (
    <li>
      <button
        type="button"
        data-side={paper.id}
        aria-label={`${paper.title}, ${formatDate(paper.date)}: ${says}. See the whole paper about ${medicine.toLowerCase()}`}
        onClick={() => navigate(sourcePath(source), { state: { whole: true } })}
        className="flex min-h-tap w-full items-center gap-3 rounded-xl border border-paper-line bg-paper px-3 py-2 text-left transition-colors hover:bg-surface-sunk"
      >
        <FileText aria-hidden="true" className="size-4 shrink-0 text-accent" strokeWidth={1.75} />
        <span className="min-w-0 flex-1">
          <span data-says="true" className={notListed ? "block text-sm text-ink-muted" : "block text-sm font-medium text-ink"}>
            {says}
          </span>
          <span className="block truncate text-xs text-ink-muted">
            {paper.title} · {formatDate(paper.date)}
          </span>
        </span>
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-ink-muted" strokeWidth={1.75} />
      </button>
    </li>
  );
}

function DisagreementCard({ item, tourTarget }: { item: Disagreement; tourTarget: boolean }) {
  const tour = useTour();
  const [copied, setCopied] = useState(false);
  return (
    <li>
      <section aria-label={item.medicine} className="rounded-card border border-line bg-surface p-4 shadow-card">
        <h2 className="text-sm font-medium text-ink-muted">{item.medicine}</h2>
        <div className="mt-1 flex items-start gap-3">
          <p data-question="true" className="flex-1 text-base font-medium text-ink">
            {item.shortQuestion}
          </p>
          <CopyShareButtons
            text={item.question}
            what={`the question about ${item.medicine.toLowerCase()}`}
            onDone={() => setCopied(true)}
            tourTarget={tour.target(TOUR_STEP, tourTarget && !copied)}
          />
        </div>
        <ul aria-label="What each paper says" className="mt-3 grid gap-2 lap:grid-cols-2">
          {item.sides.map((side) => (
            <ProofRow key={side.paper.id} side={side} medicine={item.medicine} />
          ))}
        </ul>
      </section>
    </li>
  );
}

export function Disagree() {
  const view = useView();
  const { state, actions } = useStory();
  const inOwnSpace = useInOwnSpace();

  if (inOwnSpace) return <OwnSpace title={TITLE} />;

  const owner = getPerson(SPACE_OWNER_ID);
  const items = buildDisagreements(view, owner.firstName);
  const feedback = state.feedback[FEEDBACK_ID];

  return (
    <div className="space-y-4 px-4 pb-8 pt-3">
      <Link
        to="/home"
        className="-ml-2 inline-flex min-h-tap items-center gap-1 rounded-full px-2 text-sm font-medium hover:bg-surface-sunk"
      >
        <ChevronLeft aria-hidden="true" className="size-5" strokeWidth={1.75} />
        Back to the summary
      </Link>

      <header>
        <h1 className="text-xl font-medium">{TITLE}</h1>
        <p className="mt-1 text-sm text-ink-muted">
          {items.length > 0
            ? `Two papers say different things. ${view.isOwner ? "Your" : `${owner.firstName}'s`} doctor or pharmacist can say which is right.`
            : "No questions yet. Papers not added, not read, or kept private are not checked."}
        </p>
      </header>

      <PrivateNotes notes={view.privateNotes} />

      <ul className="space-y-4">
        {items.map((item, index) => (
          <DisagreementCard key={item.key} item={item} tourTarget={index === 0} />
        ))}
      </ul>

      {/* What was read and what was not. It stays on the page, after the questions. */}
      <CoverageLine coverage={view.coverage} />

      <div className="flex items-center justify-between gap-3 px-1">
        <p className="text-sm text-ink-muted" aria-live="polite">
          {feedback ? "Thanks. Nothing in the space changed." : "How was this?"}
        </p>
        <FeedbackButtons
          value={feedback}
          onGood={() => actions.giveFeedback(FEEDBACK_ID, "good")}
          onBad={() => actions.giveFeedback(FEEDBACK_ID, "bad")}
        />
      </div>
    </div>
  );
}
