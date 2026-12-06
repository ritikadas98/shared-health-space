import { PAPER_IDS } from "../data/papers";
import type { Paper, PassageId } from "../lib/types";

type RecordImageProps = {
  /** A record as returned by getView, so hidden lines are already gone. */
  paper: Paper;
  /** The line a source pointed at. On a printed sheet its bar takes the teal. */
  highlightPassageId?: PassageId;
  className?: string;
};

/** A line nobody could read: a pen scrawl with no letters in it. */
export function Scrawl({ className = "h-6 w-3/5" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 150 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 14c4-9 8-10 10-2s5 7 8-1 6-8 9 1 6 8 10-2 5-6 8 2 7 6 10-1 6-7 9 2 6 5 9-2 6-4 8 1 7 5 11-1 6-4 9 0 6 3 10-1 7-3 12 0 6 2 12-1" />
      <path d="M96 9c5 3 9 6 16 5" />
    </svg>
  );
}

/** The handwritten prescription: a clinic's pad, uneven pen lines, and one line that is only a scrawl. */
function PrescriptionPad({ paper }: { paper: Paper }) {
  const tilts = ["-rotate-1", "rotate-[0.6deg]", "-rotate-[0.4deg]"];
  const shifts = ["ml-1", "ml-2", "ml-1.5"];
  return (
    <div className="w-[17.5rem] max-w-full -rotate-1 rounded-page border border-paper-line bg-paper px-4 pb-4 pt-3 text-paper-ink shadow-page">
      <p className="border-b border-paper-line pb-1.5 text-center text-2xs font-medium">{paper.source}</p>
      <p className="mt-1 font-hand text-2xl leading-7">Rx</p>
      <div className="font-hand text-xl leading-7">
        {paper.passages.map((passage, index) => (
          <p key={passage.id} className={`origin-left border-b border-paper-line/70 py-0.5 ${tilts[index % tilts.length]} ${shifts[index % shifts.length]}`}>
            {passage.unreadable ? <Scrawl /> : passage.text}
          </p>
        ))}
      </div>
    </div>
  );
}

/** A bar's width follows the length of its line, so the sheet has the shape of the record. */
function barWidth(text: string): string {
  return `${Math.min(100, Math.max(28, Math.round(text.length * 1.6)))}%`;
}

/** A printed record: a clean sheet with the issuer's name and a bar for each line. */
function PrintedSheet({ paper, highlightPassageId }: { paper: Paper; highlightPassageId?: PassageId }) {
  const pages = new Set(paper.passages.map((passage) => passage.page).filter((page) => page !== undefined)).size;
  return (
    <div className="relative w-36">
      {/* A second sheet behind, when the record has more than one page. */}
      {pages > 1 && <div className="absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-page border border-paper-line bg-paper" />}
      <div className="relative min-h-44 rounded-page border border-paper-line bg-paper px-3 pb-4 pt-3 text-paper-ink shadow-page">
        <p className="text-2xs font-medium leading-tight">{paper.source}</p>
        <div className="mt-1.5 h-px bg-paper-line" />
        <div className="mt-2.5 space-y-1.5">
          {paper.passages.map((passage) => (
            <div
              key={passage.id}
              style={{ width: passage.unreadable ? "40%" : barWidth(passage.text) }}
              className={`h-1.5 rounded-full ${
                passage.id === highlightPassageId ? "bg-accent" : passage.unreadable ? "bg-paper-smudge/60 blur-[1.5px]" : "bg-paper-smudge/40"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * The record as it looks: a small drawing of the original, so what was read
 * can be held against it. One image to a screen reader, since the lines
 * themselves are listed under it. Drawn in code: nothing is uploaded or loaded.
 */
export function RecordImage({ paper, highlightPassageId, className = "" }: RecordImageProps) {
  const handwritten = paper.id === PAPER_IDS.handwrittenPrescription;
  return (
    <div
      role="img"
      aria-label={handwritten ? "Image of the handwritten prescription" : `Image of the record from ${paper.source}`}
      data-record-image={handwritten ? "handwritten" : "printed"}
      className={`flex justify-center overflow-hidden rounded-card bg-surface-soft px-4 py-5 ${className}`}
    >
      {handwritten ? <PrescriptionPad paper={paper} /> : <PrintedSheet paper={paper} highlightPassageId={highlightPassageId} />}
    </div>
  );
}
