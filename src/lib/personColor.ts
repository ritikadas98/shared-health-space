import type { PersonId } from "./types";

// The one place that says which colour belongs to which person. Stevie is
// soft peach, Clara is sage, Sam is lavender. The values live in
// tailwind.config.ts. Class names are written out in full so Tailwind keeps them.

export type PersonColor = {
  /** The plain name of the colour, for the preview page. */
  name: string;
  /** Pastel fill. */
  fill: string;
  /** Darker text of the same hue. Meets WCAG AA on the fill. */
  text: string;
  /** A border of the same hue, between the two. */
  border: string;
};

const PERSON_COLORS: Record<PersonId, PersonColor> = {
  stevie: {
    name: "Soft peach",
    fill: "bg-person-stevie-tint",
    text: "text-person-stevie-ink",
    border: "border-person-stevie-line",
  },
  clara: {
    name: "Sage",
    fill: "bg-person-clara-tint",
    text: "text-person-clara-ink",
    border: "border-person-clara-line",
  },
  sam: {
    name: "Lavender",
    fill: "bg-person-sam-tint",
    text: "text-person-sam-ink",
    border: "border-person-sam-line",
  },
};

export function personColor(id: PersonId): PersonColor {
  return PERSON_COLORS[id];
}
