import { useMemo, useRef, useState } from "react";
import { RECORD_TYPE_LABELS } from "../content/words";
import { PAPERS } from "../data/papers";
import { SPACE_OWNER_ID, getPerson } from "../data/people";
import { capitalise, listOf } from "../lib/format";
import { HIDDEN_BY_DEFAULT } from "../lib/types";
import type { Paper, PersonId } from "../lib/types";
import { seenBy } from "../lib/visibility";
import type { SeenBy } from "../lib/visibility";
import { useStory } from "../state/story";
import { Button } from "./Button";
import { ConfirmSheet } from "./ConfirmSheet";

// The patient's rows for hiding one paper or one medicine. Who
// sees each thing is asked of visibility.ts. Nothing here decides it.

/** Who sees each paper and medicine, under the choices as they stand. For the patient's screens only. */
// eslint-disable-next-line react-refresh/only-export-components
export function useSeenBy(): SeenBy {
  const { state } = useStory();
  return useMemo(() => seenBy({ papers: PAPERS, sharing: state.sharing, ownerId: SPACE_OWNER_ID }), [state.sharing]);
}

function names(ids: PersonId[]): string {
  return listOf(ids.map((id) => getPerson(id).firstName));
}

/** Who else sees one record, in the patient's own words. Used here and in the record's details. */
// eslint-disable-next-line react-refresh/only-export-components
export function seenStatus(paper: Paper, seen: PersonId[], hidden: boolean): string {
  if (hidden) return paper.medicines.length > 0 ? "Hidden. Its medicines stay in the medicine list." : "Hidden from others.";
  if (seen.length > 0) return `Seen by ${names(seen)}`;
  if (HIDDEN_BY_DEFAULT.includes(paper.recordType)) return `Only you. ${RECORD_TYPE_LABELS[paper.recordType]} starts hidden.`;
  return "Only you";
}

const ROW = "flex items-center gap-3 py-3 tight:flex-wrap";

/** One paper, with who sees it and a way to hide it. Hiding says, quietly, that its medicines stay. */
export function PaperHideRow({ paper, seen }: { paper: Paper; seen: PersonId[] }) {
  const { state, actions } = useStory();
  const hidden = state.sharing.hiddenPaperIds.includes(paper.id);

  const status = seenStatus(paper, seen, hidden);

  return (
    <li className={ROW} data-paper-row={paper.id}>
      <div className="min-w-0 flex-1 tight:basis-full">
        <p className="font-medium">{paper.title}</p>
        <p className="text-sm text-ink-muted" aria-live="polite">
          {status}
        </p>
      </div>
      <Button
        size="sm"
        variant="secondary"
        className="shrink-0"
        aria-label={hidden ? `Show ${paper.title} again` : `Hide ${paper.title}`}
        onClick={() => actions.setPaperHidden(paper.id, !hidden)}
      >
        {hidden ? "Show again" : "Hide"}
      </Button>
    </li>
  );
}

/** The other people in the space, by first name: "Clara and Sam". "others" when there is nobody. */
// eslint-disable-next-line react-refresh/only-export-components
export function useOthersNames(): string {
  const { state } = useStory();
  const others = Object.keys(state.sharing.byPerson) as PersonId[];
  return others.length > 0 ? names(others) : "others";
}

/** The plain question asked before a medicine is hidden. The choice that changes nothing comes first. */
export function HideMedicineSheet({ ingredient, onConfirm, onClose }: { ingredient: string; onConfirm: () => void; onClose: () => void }) {
  const who = useOthersNames();
  return (
    <ConfirmSheet
      title={`Hide ${ingredient} from others?`}
      body={`${capitalise(who)} will no longer see it. A doctor using the summary may not know about it.`}
      confirmLabel="Hide it"
      cancelLabel="Keep it shared"
      onConfirm={onConfirm}
      onClose={onClose}
    />
  );
}

/** One medicine, with who sees it. Hiding it asks a plain question first. Showing it again does not. */
export function MedicineHideRow({ ingredient, seen }: { ingredient: string; seen: PersonId[] }) {
  const { state, actions } = useStory();
  const [asking, setAsking] = useState(false);
  const rowRef = useRef<HTMLLIElement>(null);
  const hidden = state.sharing.hiddenIngredients.includes(ingredient);

  const close = () => {
    setAsking(false);
    rowRef.current?.querySelector("button")?.focus();
  };

  let status: string;
  if (hidden) status = "Hidden from others";
  else if (seen.length > 0) status = `Seen by ${names(seen)}`;
  else status = "Only you";

  return (
    <li ref={rowRef} className={ROW} data-medicine-row={ingredient}>
      <div className="min-w-0 flex-1 tight:basis-full">
        <p className="font-medium">{capitalise(ingredient)}</p>
        <p className="text-sm text-ink-muted" aria-live="polite">
          {status}
        </p>
      </div>
      <Button
        size="sm"
        variant="secondary"
        className="shrink-0"
        aria-haspopup={hidden ? undefined : "dialog"}
        aria-label={hidden ? `Show ${ingredient} again` : `Hide ${ingredient}`}
        onClick={() => (hidden ? actions.setIngredientHidden(ingredient, false) : setAsking(true))}
      >
        {hidden ? "Show again" : "Hide"}
      </Button>
      {asking && (
        <HideMedicineSheet
          ingredient={ingredient}
          onConfirm={() => {
            actions.setIngredientHidden(ingredient, true);
            close();
          }}
          onClose={close}
        />
      )}
    </li>
  );
}
