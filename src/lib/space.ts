import type { Person, PersonId, SharingChoices } from "./types";

/**
 * Who is actually in the shared space. Until the patient accepts, the space
 * is only the notes of the person who started it. After that it is the
 * patient, then everyone she shares with. A removed person drops out.
 */
export function peopleInSpace(input: {
  people: Person[];
  ownerId: PersonId;
  starterId: PersonId;
  accepted: boolean;
  sharing: SharingChoices;
}): Person[] {
  const { people, ownerId, starterId, accepted, sharing } = input;
  if (!accepted) return people.filter((person) => person.id === starterId);
  return [
    ...people.filter((person) => person.id === ownerId),
    ...people.filter((person) => person.id !== ownerId && sharing.byPerson[person.id]),
  ];
}
