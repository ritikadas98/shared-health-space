import type { Person, PersonId } from "../lib/types";

// The people in the story. All made up. No real person is meant.

export const PEOPLE: Person[] = [
  {
    id: "clara",
    firstName: "Clara",
    fullName: "Clara Marsh",
    role: "helper",
    relation: "Stevie's daughter. She looks after her mother and started the space.",
  },
  {
    id: "stevie",
    firstName: "Stevie",
    fullName: "Stevie Marsh",
    role: "patient",
    relation: "The patient. She owns the space once she accepts.",
    age: 72,
  },
  {
    id: "sam",
    firstName: "Sam",
    fullName: "Sam Marsh",
    role: "caregiver",
    relation: "Stevie's son and Clara's brother. He is visiting and new to the care.",
  },
];

/** The patient owns the space once she accepts the invite. */
export const SPACE_OWNER_ID: PersonId = "stevie";

/** The helper who started the space. Until the patient accepts, it is only her notes. */
export const SPACE_STARTER_ID: PersonId = "clara";

export function getPerson(id: PersonId): Person {
  const person = PEOPLE.find((p) => p.id === id);
  if (!person) throw new Error(`No person with id ${id}`);
  return person;
}
