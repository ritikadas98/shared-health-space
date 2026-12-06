import { ChevronRight, Eye, EyeOff, FileText } from "lucide-react";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Card } from "../components/Card";
import { sourcePath } from "../components/Chips";
import { CoverageLine } from "../components/CoverageLine";
import { Fold } from "../components/Fold";
import { HideMedicineSheet, useOthersNames, useSeenBy } from "../components/HideRows";
import { IconButton } from "../components/IconButton";
import { BackToPeople, NotAcceptedYet } from "../components/PeopleParts";
import { PrivateNotes } from "../components/PrivateNotes";
import { ViewerSwitch } from "../components/ViewerSwitch";
import { SPACE_OWNER_ID, getPerson } from "../data/people";
import { countOf } from "../lib/format";
import { medicineKey } from "../lib/mismatch";
import { buildSummary, doseText } from "../lib/summary";
import type { DoseLine, MedicineRow } from "../lib/summary";
import type { View } from "../lib/types";
import type { SeenBy } from "../lib/visibility";
import { useStory, useView } from "../state/story";
import { useInOwnSpace } from "../state/useInOwnSpace";
import { OwnSpace } from "./Placeholders";

// Screen 14: the same space, seen by the helper and by the patient.
// Both halves read useView, so each shows exactly what that person
// gets everywhere else. A hidden paper leaves nothing behind in the helper's
// view but the standard coverage line. Its medicines stay in her list unless
// the patient hides them too, which asks a plain question first. Both sides
// lead with the one line that differs: the medicine whose paper the
// helper is not shown. Everything that reads the same is folded under it.

const TITLE = "Two views";

const LINK =
  "flex min-h-12 items-center justify-between gap-3 rounded-card border border-line bg-surface px-4 py-2.5 font-medium hover:bg-surface-soft";

const ROW = "flex min-h-tap w-full items-center gap-3 rounded-xl border border-paper-line bg-paper px-3 py-2 text-left";

/** The other person this screen compares the patient with. */
const HELPER_ID = "clara";

type Line = { row: MedicineRow; dose: DoseLine };

/**
 * A line the two views differ on, as a row of proof. With a paper the viewer
 * can open, the row is a link to it, with the teal paper mark and who else is
 * shown it. With none, it says so and goes nowhere: no title, no place, no date.
 */
function DifferentRow({ row, dose, seen, ingredient }: Line & { seen?: SeenBy; ingredient: string }) {
  const { state } = useStory();
  const who = useOthersNames();
  const hidden = state.sharing.hiddenIngredients.includes(ingredient);
  const cite = dose.cites[0];
  const words = (
    <>
      <span className="block text-sm font-medium text-ink">{row.name}</span>
      <span className="block text-sm text-ink-muted">{doseText(dose)}</span>
    </>
  );
  if (!cite) {
    return (
      <li data-medicine={row.key} className={ROW}>
        <EyeOff aria-hidden="true" className="size-4 shrink-0 text-ink-muted" strokeWidth={1.75} />
        <span className="min-w-0 flex-1">
          {words}
          <span className="block text-xs text-ink-muted">Record not shared with you</span>
        </span>
      </li>
    );
  }
  const onlyOwner = dose.cites.every((entry) => (seen?.papers[entry.source.paperId] ?? []).length === 0);
  return (
    <li data-medicine={row.key} className="flex items-center gap-2 tight:flex-wrap tight:justify-end">
      <Link to={sourcePath(cite.source)} className={`${ROW} min-w-0 flex-1 transition-colors hover:bg-surface-sunk tight:basis-full`}>
        <FileText aria-hidden="true" className="size-4 shrink-0 text-accent" strokeWidth={1.75} />
        <span className="min-w-0 flex-1">
          {words}
          <span data-context="true" className="block text-xs text-ink-muted">
            {hidden
              ? `Hidden from ${who}`
              : `${cite.paperTitle} · ${onlyOwner ? "Only you" : `Not shared with ${getPerson(HELPER_ID).firstName}`}`}
          </span>
        </span>
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-ink-muted" strokeWidth={1.75} />
      </Link>
      {seen && <HideToggle ingredient={ingredient} hidden={hidden} who={who} />}
    </li>
  );
}

/**
 * The patient's own action on a row: hide this medicine from the others, or
 * show it again. It sits beside the row, so the row's tap still opens the
 * paper. Hiding asks a plain question first. Showing again does not.
 */
function HideToggle({ ingredient, hidden, who }: { ingredient: string; hidden: boolean; who: string }) {
  const { actions } = useStory();
  const [asking, setAsking] = useState(false);
  const holder = useRef<HTMLSpanElement>(null);
  const close = () => {
    setAsking(false);
    holder.current?.querySelector("button")?.focus();
  };
  return (
    <span ref={holder} className="inline-flex shrink-0">
      {hidden ? (
        <IconButton
          icon={Eye}
          label={`Show ${ingredient} to ${who}`}
          title="Show"
          onClick={() => actions.setIngredientHidden(ingredient, false)}
        />
      ) : (
        <IconButton
          icon={EyeOff}
          label={`Hide ${ingredient} from ${who}`}
          title="Hide"
          aria-haspopup="dialog"
          onClick={() => setAsking(true)}
        />
      )}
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
    </span>
  );
}

/** A line both views share: name and dose on one line, and a tap to its paper. */
function SameRow({ row, dose }: Line) {
  const cite = dose.cites[0];
  if (!cite) return null;
  return (
    <li data-medicine={row.key}>
      <Link to={sourcePath(cite.source)} className="flex min-h-tap items-center gap-3 py-2 text-sm hover:bg-surface-soft">
        <span className="min-w-0 flex-1">
          <span className="font-medium text-ink">{row.name}</span> <span className="text-ink-muted">{doseText(dose)}</span>
        </span>
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-ink-muted" strokeWidth={1.75} />
      </Link>
    </li>
  );
}

/**
 * The medicine list of whoever is viewing, cut down to what the two views
 * differ on. Those lines lead, in a card of their own. The rest is the same
 * on both sides and stays folded. `seen` is the patient's alone.
 */
function MedicineList({ view, seen }: { view: View; seen?: SeenBy }) {
  const lines: Line[] = buildSummary(view).medicines.flatMap((row) => row.doses.map((dose) => ({ row, dose })));
  // For the helper: a line with no paper she can open. For the patient: a line whose papers the helper is not shown.
  const differs = ({ dose }: Line) =>
    dose.cites.length === 0 ||
    (seen !== undefined && dose.cites.every((entry) => !(seen.papers[entry.source.paperId] ?? []).includes(HELPER_ID)));
  const different = lines.filter(differs);
  const same = lines.filter((line) => !differs(line));
  const sameCount = new Set(same.map((line) => line.row.key)).size;
  return (
    <section aria-label="Medicine list" className="space-y-4">
      {different.length > 0 && (
        <div className="rounded-card border border-line bg-surface p-4 shadow-card">
          <h2 className="text-sm font-medium text-ink-muted">What's different</h2>
          <ul className="mt-3 grid grid-cols-1 gap-2">
            {different.map((line) => (
              <DifferentRow key={`${line.row.key}/${line.dose.strengthMg}/${line.dose.frequency}`} {...line}
                seen={seen}
                ingredient={view.medicines.find((medicine) => medicineKey(medicine) === line.row.key)?.ingredient ?? line.row.name.toLowerCase()}
              />
            ))}
          </ul>
        </div>
      )}
      {same.length > 0 && (
        <Fold
          title={different.length > 0 ? countOf(sameCount, "other medicine", "other medicines") : countOf(sameCount, "medicine", "medicines")}
          count="Same in both views"
        >
          <ul className="divide-y divide-line">
            {same.map((line) => (
              <SameRow key={`${line.row.key}/${line.dose.strengthMg}/${line.dose.frequency}`} {...line} />
            ))}
          </ul>
        </Fold>
      )}
    </section>
  );
}

/** The patient's side: what differs, with a way to hide it on the row itself. Hiding a whole paper lives under "Who sees what". */
function OwnerSide({ view }: { view: View }) {
  const seen = useSeenBy();
  return (
    <>
      <PrivateNotes notes={view.privateNotes} />
      <MedicineList view={view} seen={seen} />
      <CoverageLine coverage={view.coverage} />
      <Link to="/people/sharing" className={LINK}>
        Who sees what
        <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-ink-muted" strokeWidth={1.75} />
      </Link>
    </>
  );
}

/** The helper's side: her medicine list, her papers and her coverage line. Nothing else. */
function HelperSide({ view }: { view: View }) {
  const owner = getPerson(SPACE_OWNER_ID);
  return (
    <>
      <MedicineList view={view} />
      <CoverageLine coverage={view.coverage} />
      <Link to="/home" className={LINK}>
        {owner.firstName}'s summary
        <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-ink-muted" strokeWidth={1.75} />
      </Link>
    </>
  );
}

export function TwoViews() {
  const { state } = useStory();
  const view = useView();
  const inOwnSpace = useInOwnSpace();
  if (inOwnSpace) return <OwnSpace title={TITLE} />;

  const viewer = getPerson(state.viewerId);
  const inSpace = view.isOwner || state.sharing.byPerson[state.viewerId] !== undefined;

  return (
    <div className="space-y-4 px-4 pb-8 pt-3">
      <BackToPeople />
      <header>
        <h1 className="text-xl font-medium">{TITLE}</h1>
        {state.accepted && <p className="mt-1 text-sm text-ink-muted">The same space, seen two ways.</p>}
      </header>

      {!state.accepted ? (
        <NotAcceptedYet />
      ) : (
        <>
          <ViewerSwitch />
          <div aria-live="polite" className="sr-only">
            Viewing as {viewer.firstName}
          </div>
          {view.isOwner ? (
            <OwnerSide view={view} />
          ) : inSpace ? (
            <HelperSide view={view} />
          ) : (
            <Card tone="soft">
              <p className="font-medium">{viewer.firstName} is no longer in this space</p>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
