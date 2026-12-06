// The four sections of the summary, and the words each one is called by.

export type SectionKind = "conditions" | "medicines" | "events" | "doctors";

export const SECTION_LABELS: Record<SectionKind, string> = {
  conditions: "Conditions",
  medicines: "Prescribed medicines",
  events: "Recent events",
  doctors: "Care team and places",
};

export const SECTION_KINDS: readonly SectionKind[] = ["conditions", "medicines", "events", "doctors"];
