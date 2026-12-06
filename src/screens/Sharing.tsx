import { ChevronRight } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Avatar } from "../components/Avatar";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { ConfirmSheet } from "../components/ConfirmSheet";
import { Fold } from "../components/Fold";
import { MedicineHideRow, PaperHideRow, useSeenBy } from "../components/HideRows";
import { BackToPeople, NotAcceptedYet } from "../components/PeopleParts";
import { PrivateNotes } from "../components/PrivateNotes";
import { Sheet } from "../components/Sheet";
import { Switch } from "../components/Switch";
import { RECORD_TYPE_LABELS } from "../content/words";
import { PEOPLE, SPACE_OWNER_ID, getPerson } from "../data/people";
import { countOf } from "../lib/format";
import { RECORD_TYPES } from "../lib/types";
import type { Person, RecordType } from "../lib/types";
import { presetOf } from "../lib/visibility";
import type { SharingPreset } from "../lib/visibility";
import { useStory, useView } from "../state/story";
import { useInOwnSpace } from "../state/useInOwnSpace";
import { OwnSpace } from "./Placeholders";

// Screen 4: who sees what, the patient's own screen. Calm first:
// one row per person with the current choice under the name. A tap opens the
// two presets, and only "Choose myself" unfolds the switches.
// Hiding one paper or one medicine sits folded underneath. Every rule lives
// in visibility.ts. This file only lays the choices out.

const TITLE = "Who sees what";

const PRESETS: { id: SharingPreset; label: string; hint?: string }[] = [
  {
    id: "suggested",
    label: "Share everything except private notes (suggested)",
    hint: "Mental and sexual health stay hidden.",
  },
  { id: "custom", label: "Choose myself" },
];

/** The current choice in a few words, for the line under a person's name. */
function choiceLine(types: Record<RecordType, boolean>, ownerName: string): string {
  if (presetOf(types) === "suggested") return "Everything except private notes";
  const on = RECORD_TYPES.filter((type) => types[type]).length;
  return `Chosen by ${ownerName}: ${on} of ${RECORD_TYPES.length} types`;
}

/** The two presets for one person. Only "Choose myself" unfolds the switches. Removing sits last, quietly. */
function PersonSheet({
  person,
  types,
  onClose,
  onRemove,
}: {
  person: Person;
  types: Record<RecordType, boolean>;
  onClose: () => void;
  onRemove: () => void;
}) {
  const { actions } = useStory();
  const group = useId();
  // "Choose myself" stays open even while the switches still match the suggested set.
  const [choosing, setChoosing] = useState(false);
  const preset: SharingPreset = choosing ? "custom" : presetOf(types);

  const pick = (id: SharingPreset) => {
    setChoosing(id === "custom");
    if (id === "suggested") actions.shareSuggested(person.id);
  };

  return (
    <Sheet title={`What ${person.firstName} sees`} onClose={onClose}>
      <fieldset className="mt-3">
        <legend className="sr-only">Choice for {person.firstName}</legend>
        <div className="space-y-2">
          {PRESETS.map((option) => (
            <label key={option.id} className="group block cursor-pointer">
              <input
                type="radio"
                name={group}
                value={option.id}
                checked={preset === option.id}
                onChange={() => pick(option.id)}
                data-keep={preset === option.id ? "true" : undefined}
                className="peer sr-only"
              />
              <span className="flex items-start gap-3 rounded-xl border border-line px-3 py-2.5 transition-colors hover:border-line-strong peer-checked:border-ink peer-checked:shadow-[inset_0_0_0_1px_theme(colors.ink.DEFAULT)] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink">
                <span
                  aria-hidden="true"
                  className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-line-strong group-has-[:checked]:border-ink"
                >
                  <span className="size-2.5 rounded-full bg-ink opacity-0 group-has-[:checked]:opacity-100" />
                </span>
                <span className="min-w-0">
                  <span className="block font-medium">{option.label}</span>
                  {option.hint && <span className="block text-sm text-ink-muted">{option.hint}</span>}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {preset === "custom" && (
        <ul aria-label={`Types of record ${person.firstName} sees`} className="mt-3 animate-unfold space-y-3 rounded-xl bg-surface-soft px-3 py-3">
          {RECORD_TYPES.map((type) => (
            <li key={type}>
              <Switch
                label={RECORD_TYPE_LABELS[type]}
                checked={types[type]}
                onChange={(shared) => actions.setSharing(person.id, type, shared)}
              />
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5 flex flex-col gap-1">
        <Button onClick={onClose}>Done</Button>
        <Button variant="ghost" size="sm" className="text-ink-muted" onClick={onRemove}>
          Remove {person.firstName}
        </Button>
      </div>
    </Sheet>
  );
}

/** One person, one row: who, and what they see now. The choices are one tap away. */
function PersonRow({ person, types }: { person: Person; types: Record<RecordType, boolean> }) {
  const { actions } = useStory();
  const rowRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState<"choices" | "remove" | null>(null);
  const owner = getPerson(SPACE_OWNER_ID);

  const close = () => {
    setOpen(null);
    rowRef.current?.focus();
  };

  return (
    <li data-person={person.id}>
      <button
        ref={rowRef}
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen("choices")}
        className="flex min-h-tap w-full items-center gap-3 rounded-xl px-1 py-2.5 text-left transition-colors hover:bg-surface-soft"
      >
        <Avatar person={person} size="md" />
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-ink">{person.firstName}</span>
          <span data-choice="true" className="block text-sm text-ink-muted">
            {choiceLine(types, owner.firstName)}
          </span>
        </span>
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-ink-muted" strokeWidth={1.75} />
      </button>
      {open === "choices" && <PersonSheet person={person} types={types} onClose={close} onRemove={() => setOpen("remove")} />}
      {open === "remove" && (
        <ConfirmSheet
          title={`Remove ${person.firstName}?`}
          body={`${person.firstName} will no longer see anything in this space.`}
          confirmLabel={`Remove ${person.firstName}`}
          cancelLabel={`Keep ${person.firstName}`}
          onConfirm={() => {
            setOpen(null);
            actions.removePerson(person.id);
          }}
          onClose={close}
        />
      )}
    </li>
  );
}

export function Sharing() {
  const { state, actions } = useStory();
  const view = useView();
  const seen = useSeenBy();
  const inOwnSpace = useInOwnSpace();
  if (inOwnSpace) return <OwnSpace title={TITLE} />;

  const owner = getPerson(SPACE_OWNER_ID);
  const others = PEOPLE.filter((person) => person.id !== SPACE_OWNER_ID && state.sharing.byPerson[person.id]);
  // Only the patient's own view is laid out below, so every paper and medicine is hers to list.
  const ingredients = [...new Set(view.medicines.map((medicine) => medicine.ingredient))];
  const hiddenPapers = state.sharing.hiddenPaperIds.length;
  const hiddenMedicines = state.sharing.hiddenIngredients.length;

  return (
    <div className="space-y-4 px-4 pb-8 pt-3">
      <BackToPeople />
      <header>
        <h1 className="text-xl font-medium">{TITLE}</h1>
        {state.accepted && view.isOwner && <p className="mt-1 text-sm text-ink-muted">One choice for each person. Tap to change it.</p>}
      </header>

      {!state.accepted ? (
        <NotAcceptedYet />
      ) : !view.isOwner ? (
        <Card tone="soft">
          <p className="font-medium">{owner.firstName} chooses who sees what</p>
          <p className="mt-1 text-sm text-ink-muted">Only the patient can change this.</p>
          <Button size="sm" className="mt-3 min-h-tap" onClick={() => actions.setViewer("stevie")}>
            View as {owner.firstName}
          </Button>
        </Card>
      ) : (
        <>
          <PrivateNotes notes={view.privateNotes} />

          {others.length > 0 && (
            <section aria-labelledby="sharing-people" className="rounded-card border border-line bg-surface px-3 pb-1 pt-3.5 shadow-card">
              <h2 id="sharing-people" className="px-1 text-sm font-medium text-ink-muted">
                People in this space
              </h2>
              <ul className="mt-1 divide-y divide-line">
                {others.map((person) => {
                  const types = state.sharing.byPerson[person.id];
                  return types ? <PersonRow key={person.id} person={person} types={types} /> : null;
                })}
              </ul>
            </section>
          )}
          {others.length === 0 && (
            <Card tone="soft">
              <p className="font-medium">No one else is in this space</p>
            </Card>
          )}

          <Fold
            title="Hide one record"
            count={hiddenPapers > 0 ? `${hiddenPapers} hidden` : countOf(view.papers.length, "record", "records")}
          >
            <ul className="divide-y divide-line">
              {view.papers.map((paper) => (
                <PaperHideRow key={paper.id} paper={paper} seen={seen.papers[paper.id] ?? []} />
              ))}
            </ul>
          </Fold>

          <Fold
            title="Hide one medicine"
            count={hiddenMedicines > 0 ? `${hiddenMedicines} hidden` : countOf(ingredients.length, "medicine", "medicines")}
          >
            <ul className="divide-y divide-line">
              {ingredients.map((ingredient) => (
                <MedicineHideRow key={ingredient} ingredient={ingredient} seen={seen.medicines[ingredient] ?? []} />
              ))}
            </ul>
          </Fold>
        </>
      )}
    </div>
  );
}
