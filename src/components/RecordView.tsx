import { Check } from "lucide-react";
import { RECORD_TYPE_LABELS } from "../content/words";
import { SPACE_OWNER_ID, getPerson } from "../data/people";
import { capitalise, formatDate } from "../lib/format";
import type { Paper, Passage, PassageId } from "../lib/types";
import { useStory } from "../state/story";
import { seenStatus, useSeenBy } from "./HideRows";
import { RecordImage } from "./RecordImage";
import { UnreadableRow } from "./UnreadableRow";

type RecordViewProps = {
  /** A record as returned by getView, so hidden lines are already gone. */
  paper: Paper;
  /** The line a source pointed at. It gets the teal tint. */
  highlightPassageId?: PassageId;
  /** True when the source pointed at who issued the record. Then that name gets the tint. */
  highlightSource?: boolean;
  /** Show only the title and the cited line. The screen offers the rest. */
  citedOnly?: boolean;
  /** The level of the record's title. 1 when the record is the screen, 2 under a screen's own heading. */
  headingLevel?: 1 | 2;
};

const LABEL = "text-sm font-medium text-ink-muted";

/** Groups lines by page, keeping their order. Records with no page numbers are one group. */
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

/** "PDF, 2 pages", "Photo", "Portal record, from the patient portal". */
function addedAs(paper: Paper): string {
  const type = paper.type === "PDF" ? "PDF" : capitalise(paper.type);
  return paper.typeDetail ? `${type}, ${paper.typeDetail.charAt(0).toLowerCase()}${paper.typeDetail.slice(1)}` : type;
}

/** Who can see the record. The patient gets names. Everyone else is told only that she chooses. */
function SeenLine({ paper }: { paper: Paper }) {
  const { state } = useStory();
  const seen = useSeenBy();
  const owner = getPerson(SPACE_OWNER_ID);
  if (state.viewerId !== SPACE_OWNER_ID) return <>Shared with you. {owner.firstName} chooses who sees it.</>;
  return <>{seenStatus(paper, seen.papers[paper.id] ?? [], state.sharing.hiddenPaperIds.includes(paper.id))}</>;
}

/**
 * One record, the same wherever it opens: its title, place and date, the
 * record as it looks, what was read from it line by line, and a few details.
 * Opened from a source it can fold to the one cited line.
 */
export function RecordView({ paper, highlightPassageId, highlightSource = false, citedOnly = false, headingLevel = 1 }: RecordViewProps) {
  const { state } = useStory();
  const Title = headingLevel === 1 ? "h1" : "h2";
  const Sub = headingLevel === 1 ? "h2" : "h3";
  const allGroups = byPage(paper.passages);
  const pageCount = allGroups.filter((group) => group.page !== null).length;
  // Folded, the page keeps its number, so the line still has a place in the record.
  const groups = citedOnly
    ? allGroups
        .map((group) => ({ ...group, passages: group.passages.filter((passage) => passage.id === highlightPassageId) }))
        .filter((group) => group.passages.length > 0)
    : allGroups;
  /** By line: the medicine whose name a person has confirmed. */
  const confirmed = new Set(
    paper.medicines.filter((medicine) => state.confirmedNames.includes(medicine.ingredient)).map((medicine) => medicine.source.passageId),
  );

  return (
    <article aria-label={paper.title} className="space-y-4">
      <header>
        <Title className={headingLevel === 1 ? "text-xl font-medium" : "text-lg font-medium"}>{paper.title}</Title>
        <p className="mt-1 text-sm text-ink-muted">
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
      </header>

      {!citedOnly && <RecordImage paper={paper} highlightPassageId={highlightPassageId} />}

      {groups.length > 0 && (
        <section aria-label="What I read" className="space-y-2">
          {!citedOnly && <Sub className={LABEL}>What I read</Sub>}
          <div className="divide-y divide-line rounded-card border border-line bg-surface">
            {groups.map((group) => (
              <div key={group.page ?? "all"}>
                {group.page !== null && (
                  <p className="px-4 pt-3 text-xs font-medium text-ink-muted">
                    Page {group.page} of {pageCount}
                  </p>
                )}
                <ul className="divide-y divide-line">
                  {group.passages.map((passage) => {
                    if (passage.unreadable) {
                      return <UnreadableRow key={passage.id} lineNumber={paper.passages.indexOf(passage) + 1} />;
                    }
                    const cited = passage.id === highlightPassageId;
                    return (
                      <li key={passage.id} className="px-4 py-2.5">
                        {cited ? (
                          <p data-cited="true" className="-mx-2 rounded-md border-l-2 border-accent bg-accent-tint px-2 py-1 text-base text-ink">
                            <mark className="bg-transparent text-inherit">
                              <span className="sr-only">Cited passage: </span>
                              {passage.text}
                            </mark>
                          </p>
                        ) : (
                          <p className="text-base">{passage.text}</p>
                        )}
                        {confirmed.has(passage.id) && (
                          <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-muted">
                            <Check aria-hidden="true" className="size-3.5" strokeWidth={2} />
                            Name confirmed
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {!citedOnly && (
        <section aria-label="Details" className="space-y-2">
          <Sub className={LABEL}>Details</Sub>
          <dl className="divide-y divide-line rounded-card border border-line bg-surface px-4 text-sm">
            {[
              { term: "Type of record", value: RECORD_TYPE_LABELS[paper.recordType] },
              { term: "Added as", value: addedAs(paper) },
              { term: "Who can see it", value: <SeenLine paper={paper} /> },
            ].map((row) => (
              <div key={row.term} className="flex items-baseline justify-between gap-4 py-2.5 tight:flex-col tight:gap-0">
                <dt className="shrink-0 text-ink-muted">{row.term}</dt>
                <dd className="min-w-0 text-right text-ink tight:text-left">{row.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </article>
  );
}
