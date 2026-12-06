import { Check } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/Button";
import { NotShared } from "../components/NotShared";
import { RecordImage } from "../components/RecordImage";
import { UnreadableRow } from "../components/UnreadableRow";
import { EXAMPLE_PAPER_ID } from "../content/words";
import { SPACE_STARTER_ID, getPerson } from "../data/people";
import { medicineName } from "../lib/questions";
import { useStory, useView } from "../state/story";
import { useInOwnSpace } from "../state/useInOwnSpace";
import { OwnSpace } from "./Placeholders";
import { BackLink } from "./Records";

// Screen 6: what was read from the photo, under the photo itself. A person
// confirms each medicine name. A line that could not be read is flagged and
// nothing is guessed for it. The record comes from useView, like every other
// screen, and nothing here adds or changes a record.

const TITLE = "What I read";

export function WhatIRead() {
  const view = useView();
  const { state, actions } = useStory();
  const navigate = useNavigate();
  if (useInOwnSpace()) return <OwnSpace title={TITLE} />;

  const paper = view.papers.find((entry) => entry.id === EXAMPLE_PAPER_ID);
  const taker = getPerson(SPACE_STARTER_ID);
  const whose = state.viewerId === taker.id ? "Your" : `${taker.firstName}'s`;
  const done = paper ? paper.medicines.filter((medicine) => state.confirmedNames.includes(medicine.ingredient)).length : 0;

  return (
    <div className="space-y-4 px-4 pb-8 pt-3">
      <BackLink to="/records/add">Add a record</BackLink>
      <header>
        <h1 className="text-xl font-medium">{TITLE}</h1>
        {paper && <p className="mt-1 text-sm text-ink-muted">{whose} photo of the handwritten prescription. Check each medicine name against it.</p>}
      </header>

      {paper ? (
        <>
          <RecordImage paper={paper} />

          <ul aria-label="Lines read from the photo" className="divide-y divide-line rounded-card border border-line bg-surface">
            {paper.passages.map((passage) => {
              if (passage.unreadable) {
                return (
                  <UnreadableRow key={passage.id} lineNumber={paper.passages.indexOf(passage) + 1}>
                    <p className="text-sm text-ink">Ask the clinic what it says, or check the label on the bottle.</p>
                  </UnreadableRow>
                );
              }
              const medicine = paper.medicines.find((entry) => entry.source.passageId === passage.id);
              const confirmed = medicine !== undefined && state.confirmedNames.includes(medicine.ingredient);
              return (
                <li key={passage.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-medium">{passage.text}</p>
                    {medicine && <p className="text-sm text-ink-muted">Read as {medicineName(medicine)}</p>}
                  </div>
                  {medicine && (
                    <Button
                      size="sm"
                      variant="secondary"
                      aria-pressed={confirmed}
                      onClick={() => actions.confirmName(medicine.ingredient)}
                      className={`min-h-tap shrink-0 ${confirmed ? "border-transparent bg-surface-sunk hover:bg-surface-sunk" : ""}`}
                    >
                      {confirmed && <Check aria-hidden="true" className="size-4" strokeWidth={2} />}
                      {confirmed ? "Confirmed" : "Confirm"}
                      <span className="sr-only"> the name {medicineName(medicine)}</span>
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <p className="text-sm text-ink-muted" aria-live="polite">
              {done} of {paper.medicines.length} names confirmed
            </p>
            <Button onClick={() => navigate("/records/explained")}>Continue</Button>
          </div>
        </>
      ) : (
        <NotShared />
      )}
    </div>
  );
}
