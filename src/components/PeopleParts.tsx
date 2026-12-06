import { ChevronLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { SPACE_OWNER_ID, getPerson } from "../data/people";
import { Card } from "./Card";

/** The way back from a screen inside the People tab. */
export function BackToPeople() {
  return (
    <Link
      to="/people"
      className="-ml-2 inline-flex min-h-tap items-center gap-1 rounded-full px-2 text-sm font-medium hover:bg-surface-sunk"
    >
      <ChevronLeft aria-hidden="true" className="size-5" strokeWidth={1.75} />
      People
    </Link>
  );
}

/** Until the patient accepts, the space is only the starter's notes, so there is nothing to choose (D27). */
export function NotAcceptedYet() {
  const owner = getPerson(SPACE_OWNER_ID);
  return (
    <Card tone="soft">
      <p className="font-medium">{owner.firstName} has not accepted yet</p>
      <p className="mt-1 text-sm text-ink-muted">Once she accepts, she chooses what each person sees.</p>
      <Link
        to="/people/invite"
        className="mt-3 inline-flex min-h-9 items-center justify-center rounded-full border border-line-strong bg-surface px-3.5 text-sm font-medium hover:bg-surface-soft"
      >
        Invite and accept
      </Link>
    </Card>
  );
}
