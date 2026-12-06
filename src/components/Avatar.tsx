import { personColor } from "../lib/personColor";
import type { Person } from "../lib/types";

/** Two letters, because Stevie and Sam share an initial. */
function initials(person: Person): string {
  return person.firstName.slice(0, 2);
}

type AvatarProps = { person: Person; size?: "sm" | "md" | "lg" };

const SIZES = { sm: "size-6 text-2xs", md: "size-9 text-sm", lg: "size-14 text-lg" } as const;

/** A small round avatar with initials, in the person's own colour. Decorative: say the name in text nearby. */
export function Avatar({ person, size = "sm" }: AvatarProps) {
  const color = personColor(person.id);
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-medium ring-2 ring-surface ${color.fill} ${color.text} ${SIZES[size]}`}
    >
      {initials(person)}
    </span>
  );
}

/**
 * Overlapping avatars for the people in a space, with one spoken label for the group.
 * The overlap is small on purpose: any more and the next avatar covers the second letter.
 * With large text the circles step aside, so the name beside them has the room.
 */
export function AvatarStack({ people }: { people: Person[] }) {
  if (people.length === 0) return null;
  return (
    <span className="inline-flex items-center">
      <span className="sr-only">In this space: {people.map((person) => person.firstName).join(", ")}</span>
      <span aria-hidden="true" className="flex -space-x-1 tight:hidden">
        {people.map((person) => (
          <Avatar key={person.id} person={person} />
        ))}
      </span>
    </span>
  );
}
