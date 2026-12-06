/** The label that stays on every screen. The wording is fixed by the spec. */
export const CONCEPT_LABEL = "Concept prototype. Not an OpenAI product";

export function ConceptLabel({ className = "" }: { className?: string }) {
  return <p className={`text-center text-2xs text-ink-muted ${className}`}>{CONCEPT_LABEL}</p>;
}
