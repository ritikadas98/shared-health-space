import { ChevronRight } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "../components/Button";
import { Feedback } from "../components/FeedbackSheet";
import { NotShared } from "../components/NotShared";
import { UnreadableRow } from "../components/UnreadableRow";
import { EXAMPLE_PAPER_ID } from "../content/words";
import { SPACE_OWNER_ID, getPerson } from "../data/people";
import { formatDate } from "../lib/format";
import { explainRecord } from "../lib/recordExplained";
import { useView } from "../state/story";
import { useInOwnSpace } from "../state/useInOwnSpace";
import { OwnSpace } from "./Placeholders";
import { BackLink, recordPath } from "./Records";

// Screen 7: the record in plain words, and what changed since the last
// record that lists every medicine. Every line is worked out from the view
// by recordExplained.ts. A dose that differs elsewhere stays a question for
// the doctor: nothing here says which record is right.

const TITLE = "What this record says";

/** The good or bad response on this screen is stored under this id. */
const FEEDBACK_ID = "record-explained";

const LABEL = "text-sm font-medium text-ink-muted";
const ROWS = "divide-y divide-line rounded-card border border-line bg-surface";

export function Explained() {
  const view = useView();
  const navigate = useNavigate();
  if (useInOwnSpace()) return <OwnSpace title={TITLE} />;

  const owner = getPerson(SPACE_OWNER_ID);
  const paper = view.papers.find((entry) => entry.id === EXAMPLE_PAPER_ID);
  const explained = explainRecord(view, EXAMPLE_PAPER_ID, owner.firstName);

  return (
    <div className="space-y-4 px-4 pb-8 pt-3">
      <BackLink to="/records/read">What I read</BackLink>
      <header>
        <h1 className="text-xl font-medium">{TITLE}</h1>
        {paper && (
          <p className="mt-1 text-sm text-ink-muted">
            {paper.title} from {paper.source}, {formatDate(paper.date)}.
          </p>
        )}
      </header>

      {paper && explained ? (
        <>
          <section aria-labelledby="explained-plain" className="space-y-2">
            <h2 id="explained-plain" className={LABEL}>
              In plain words
            </h2>
            <ul className={`${ROWS} shadow-card`}>
              {explained.medicines.map((medicine) => (
                <li key={medicine.key} className="px-4 py-3">
                  <p className="text-base font-medium">
                    {medicine.name}
                    {medicine.kind && <span className="font-normal text-ink-muted">, a {medicine.kind}</span>}
                  </p>
                  <p className="text-sm text-ink-muted">{medicine.dose}</p>
                </li>
              ))}
              {paper.passages.map((passage, index) =>
                passage.unreadable ? <UnreadableRow key={passage.id} lineNumber={index + 1} /> : null,
              )}
            </ul>
          </section>

          <section aria-labelledby="explained-changed" className="space-y-2">
            <h2 id="explained-changed" className={LABEL}>
              Since the last record
            </h2>
            {explained.comparedWith ? (
              <>
                <ul className={ROWS}>
                  {explained.changes.map((change) => (
                    <li key={change.key} data-change={change.kind} className="px-4 py-3">
                      <p className="text-base font-medium">{change.name}</p>
                      <p className="text-sm text-ink-muted">{change.text}</p>
                    </li>
                  ))}
                </ul>
                <p className="px-1 text-xs text-ink-muted">
                  Compared with {explained.comparedWith.words}, {formatDate(explained.comparedWith.paper.date)}.
                </p>
              </>
            ) : (
              <p className="rounded-card bg-surface-soft px-4 py-3 text-sm text-ink-muted">No earlier medicine list to compare with.</p>
            )}
          </section>

          {explained.questions.length > 0 && (
            <section aria-labelledby="explained-questions" className="space-y-2">
              <h2 id="explained-questions" className={LABEL}>
                Already a question for the next visit
              </h2>
              <ul className={ROWS}>
                {explained.questions.map((item) => (
                  <li key={item.key}>
                    <Link to="/home/disagree" className="flex min-h-tap items-center gap-3 px-4 py-3 -outline-offset-2 hover:bg-surface-soft">
                      <span className="min-w-0 flex-1 text-base">{item.question}</span>
                      <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-ink-muted" strokeWidth={1.75} />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <Feedback id={FEEDBACK_ID} />

          <Button className="w-full" onClick={() => navigate(recordPath(paper.id))}>
            Done
          </Button>
        </>
      ) : (
        <NotShared />
      )}
    </div>
  );
}
