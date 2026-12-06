import { useEffect, useRef } from "react";
import { PAPER_IDS } from "../data/papers";
import { formatDate } from "../lib/format";
import type { Paper, Passage, PassageId } from "../lib/types";

type PaperViewProps = {
  /** A paper as returned by getView, so hidden lines are already gone. */
  paper: Paper;
  /** The passage a source chip pointed at. It gets the teal tint. */
  highlightPassageId?: PassageId;
  /** True when the chip pointed at who issued the paper. Then that line gets the tint. */
  highlightSource?: boolean;
  /** Show only the cited line, with the rest of the paper left out. The screen offers the rest. */
  citedOnly?: boolean;
  /** The level of the paper's title. 3 inside a section, 2 when the paper is the screen. */
  headingLevel?: 2 | 3;
  className?: string;
};

const UNREADABLE_LABEL = "Could not be read";

/** Groups passages by page, keeping their order. Papers with no page numbers are one group. */
function byPage(passages: Passage[]): { page: number | null; passages: Passage[] }[] {
  const groups: { page: number | null; passages: Passage[] }[] = [];
  for (const passage of passages) {
    const page = passage.page ?? null;
    const last = groups[groups.length - 1];
    if (last && last.page === page) last.passages.push(passage);
    else groups.push({ page, passages: [passage] });
  }
  return groups;
}

/**
 * A paper drawn as a document: an off-white page, a header, and its passages
 * as lines. Drawn in code, not as an image, so one exact line can be
 * highlighted and the text stays sharp.
 */
export function PaperView({
  paper,
  highlightPassageId,
  highlightSource = false,
  citedOnly = false,
  headingLevel = 3,
  className = "",
}: PaperViewProps) {
  const Title = headingLevel === 2 ? "h2" : "h3";
  const handwritten = paper.id === PAPER_IDS.handwrittenPrescription;
  const highlightRef = useRef<HTMLParagraphElement>(null);
  const allGroups = byPage(paper.passages);
  const pageCount = allGroups.filter((group) => group.page !== null).length;
  // Folded, the page keeps its number, so the line still has a place on the paper.
  const groups = citedOnly
    ? allGroups
        .map((group) => ({ ...group, passages: group.passages.filter((passage) => passage.id === highlightPassageId) }))
        .filter((group) => group.passages.length > 0)
    : allGroups;

  useEffect(() => {
    // Bring the cited line into view. Not every test environment has this method.
    highlightRef.current?.scrollIntoView?.({ block: "nearest" });
  }, [highlightPassageId, paper.id]);

  return (
    <article
      aria-label={paper.title}
      className={`rounded-page border border-paper-line bg-paper text-paper-ink shadow-page ${className}`}
    >
      <header className={`px-4 py-3 ${groups.length === 0 ? "" : "border-b border-paper-line"}`}>
        <Title className="text-sm font-medium text-ink">{paper.title}</Title>
        <p className="mt-0.5 text-xs text-ink-muted">
          {highlightSource ? (
            <mark data-cited="true" className="rounded border-l-2 border-accent bg-accent-tint px-1.5 py-0.5 font-medium text-ink">
              <span className="sr-only">Cited: </span>
              {paper.source}
            </mark>
          ) : (
            paper.source
          )}{" "}
          · {formatDate(paper.date)}
        </p>
        <p className="mt-0.5 text-xs text-ink-muted">
          {paper.type === "PDF" ? "PDF" : paper.type.charAt(0).toUpperCase() + paper.type.slice(1)}
          {paper.typeDetail ? `, ${paper.typeDetail.charAt(0).toLowerCase()}${paper.typeDetail.slice(1)}` : ""}
        </p>
      </header>

      <div className={`px-4 py-3 ${handwritten ? "font-hand text-lg" : "text-sm"} ${groups.length === 0 ? "hidden" : ""}`}>
        {groups.map((group, groupIndex) => (
          <section key={group.page ?? "all"} className={groupIndex > 0 ? "mt-3 border-t border-dashed border-paper-line pt-3" : ""}>
            {group.page !== null && (
              <p className="mb-2 font-sans text-xs font-medium text-ink-muted">
                Page {group.page} of {pageCount}
              </p>
            )}
            <div className={handwritten ? "space-y-2.5" : "space-y-1.5"}>
              {group.passages.map((passage, index) => {
                const tilt = handwritten ? (index % 2 === 0 ? "-rotate-1" : "-rotate-[0.5deg]") : "";
                if (passage.unreadable) {
                  return (
                    <p key={passage.id} className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className={`block h-3 w-2/5 origin-left rounded-full bg-paper-smudge/60 blur-[2.5px] ${tilt}`}
                      />
                      <span className="rounded-full border border-dashed border-line-strong bg-surface px-2 py-0.5 font-sans text-xs font-medium text-ink">
                        {UNREADABLE_LABEL}
                      </span>
                    </p>
                  );
                }
                const cited = passage.id === highlightPassageId;
                return (
                  <p
                    key={passage.id}
                    ref={cited ? highlightRef : undefined}
                    data-cited={cited ? "true" : undefined}
                    className={`origin-left ${tilt} ${
                      cited ? "-mx-2 rounded-md border-l-2 border-accent bg-accent-tint px-2 py-1 text-ink" : ""
                    }`}
                  >
                    {cited ? (
                      <mark className="bg-transparent text-inherit">
                        <span className="sr-only">Cited passage: </span>
                        {passage.text}
                      </mark>
                    ) : (
                      passage.text
                    )}
                  </p>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </article>
  );
}
