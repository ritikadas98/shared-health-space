import { Lock } from "lucide-react";
import { SPACE_OWNER_ID, getPerson } from "../data/people";
import { capitalise, countOf, listOf } from "../lib/format";
import { personColor } from "../lib/personColor";
import type { PrivateNote } from "../lib/types";

/** For the patient only: questions that someone in the space cannot see (D22). One card, however many. */
export function PrivateNotes({ notes }: { notes: PrivateNote[] }) {
  if (notes.length === 0) return null;
  const color = personColor(SPACE_OWNER_ID);
  return (
    <section aria-label="Only you can see this" className={`rounded-card border px-4 py-3 ${color.fill} ${color.border}`}>
      <p className={`flex items-center gap-1.5 text-xs font-medium ${color.text}`}>
        <Lock aria-hidden="true" className="size-3.5" strokeWidth={2} />
        Only you can see this
      </p>
      <p className="mt-1.5 text-sm text-ink">
        {countOf(notes.length, "question involves", "questions involve")} something you hid.
      </p>
      <ul className="mt-1.5 space-y-1 text-sm text-ink">
        {notes.map((note, index) => {
          const medicine = note.mismatch.kind === "different-dose" ? note.mismatch.a : note.mismatch.present;
          const names = listOf(note.hiddenFrom.map((entry) => getPerson(entry.personId).firstName));
          return (
            <li key={index}>
              <span className="font-medium">{capitalise(medicine.ingredient)}:</span> not shown to {names}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
