import { FileX, MessageSquareQuote } from "lucide-react";
import { getPerson } from "../data/people";
import { personColor } from "../lib/personColor";
import type { PersonId } from "../lib/types";

type TagProps = {
  /** family: something a family member said. no-paper: a fact that is on no paper. */
  kind: "family" | "no-paper";
  /** Who said it. The tag takes that person's colour and, with no label, reads "Said by Clara". */
  by?: PersonId;
  /** Replaces the default words, for example "Stopped, says Clara". */
  label?: string;
};

const DEFAULT_LABEL = { family: "Said by family", "no-paper": "Not in a record" } as const;

/**
 * Marks what people said, apart from what the AI read from a paper.
 * Dashed on purpose: it must not look like a teal source chip. A tag with a
 * named person carries that person's colour, so it reads as their word.
 */
export function Tag({ kind, by, label }: TagProps) {
  const Icon = kind === "family" ? MessageSquareQuote : FileX;
  const color = by ? personColor(by) : null;
  const tone = color ? `${color.border} ${color.fill} ${color.text}` : "border-line-strong bg-surface text-ink";
  const words = label ?? (by && kind === "family" ? `Said by ${getPerson(by).firstName}` : DEFAULT_LABEL[kind]);
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border border-dashed px-2 py-0.5 align-middle text-xs font-medium ${tone}`}>
      <Icon aria-hidden="true" className={`size-3.5 shrink-0 ${color ? "" : "text-ink-muted"}`} strokeWidth={2} />
      {words}
    </span>
  );
}
