import { ChevronRight, Columns2, Eye, Send } from "lucide-react";
import { Link } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { PEOPLE, SPACE_OWNER_ID, SPACE_STARTER_ID, getPerson } from "../data/people";
import { peopleInSpace } from "../lib/space";
import type { Person } from "../lib/types";
import { useStory } from "../state/story";
import { useInOwnSpace } from "../state/useInOwnSpace";
import { OwnSpace } from "./Placeholders";

// The People tab: who is in the space, and the three screens that live here
// (invite and accept, who sees what, two views).

/** A few words on what each person is to the space. */
const ROLE_WORDS: Record<Person["role"], string> = {
  patient: "Owner",
  helper: "Started the space",
  caregiver: "New to the care",
};

export function People() {
  const { state } = useStory();
  const inOwnSpace = useInOwnSpace();
  if (inOwnSpace) return <OwnSpace title="People" />;

  const owner = getPerson(SPACE_OWNER_ID);
  const asOwner = state.viewerId === SPACE_OWNER_ID;
  const inSpace = peopleInSpace({
    people: PEOPLE,
    ownerId: SPACE_OWNER_ID,
    starterId: SPACE_STARTER_ID,
    accepted: state.accepted,
    sharing: state.sharing,
  });

  const inviteLine = state.accepted
    ? `${owner.firstName} accepted. She owns the space.`
    : state.invite === "not-sent"
      ? `${owner.firstName} has no link yet.`
      : `The link is ${state.invite}. ${owner.firstName} has not accepted yet.`;

  const links = [
    {
      to: "/people/sharing",
      label: "Who sees what",
      icon: Eye,
      line: asOwner ? "You choose, person by person" : `${owner.firstName} chooses, person by person`,
    },
    { to: "/people/two-views", label: "Two views", icon: Columns2, line: "The same space, seen two ways" },
    { to: "/people/invite", label: "Invite and accept", icon: Send, line: inviteLine },
  ];

  return (
    <div className="space-y-4 px-4 pb-8 pt-5">
      <h1 className="text-xl font-medium">People</h1>

      <ul aria-label="In this space" className="divide-y divide-line rounded-card border border-line bg-surface">
        {inSpace.map((person) => (
          <li key={person.id} className="flex items-center gap-3 px-4 py-3">
            <Avatar person={person} size="md" />
            <div>
              <p className="font-medium">
                {person.firstName}
                {person.id === state.viewerId && <span className="font-normal text-ink-muted"> (you)</span>}
              </p>
              <p className="text-sm text-ink-muted">{ROLE_WORDS[person.role]}</p>
            </div>
          </li>
        ))}
      </ul>

      <nav aria-label="People screens">
        <ul className="divide-y divide-line rounded-card border border-line bg-surface">
          {links.map((link) => (
            <li key={link.to}>
              <Link
                to={link.to}
                className="flex min-h-tap items-center gap-3 px-4 py-3 -outline-offset-2 first:rounded-t-card last:rounded-b-card hover:bg-surface-soft"
              >
                <link.icon aria-hidden="true" className="size-4 shrink-0 text-ink-muted" strokeWidth={1.75} />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{link.label}</span>
                  <span className="block text-sm text-ink-muted">{link.line}</span>
                </span>
                <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-ink-muted" strokeWidth={1.75} />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
