import { ChevronLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { PaperView } from "../components/PaperView";
import { countOf } from "../lib/format";
import { HEADER_PASSAGE_ID } from "../lib/summary";
import { useView } from "../state/story";

// Screen 9: the paper behind a fact, with the exact passage highlighted.
// The paper comes from useView, so a paper the viewer may not see cannot be
// opened here, even by typing its address. It opens folded to the one cited
// line, so the fact is all there is to read. The rest of the paper is one tap
// away, and a chip that says "See the whole paper" opens it unfolded.

export function Source() {
  const { paperId, passageId } = useParams();
  const view = useView();
  const navigate = useNavigate();
  const location = useLocation();

  const paper = view.papers.find((entry) => entry.id === paperId);
  const atHeader = passageId === HEADER_PASSAGE_ID;
  const found = paper !== undefined && (atHeader || paper.passages.some((passage) => passage.id === passageId));
  const askedWhole = (location.state as { whole?: boolean } | null)?.whole === true;
  const [whole, setWhole] = useState(askedWhole);
  const moreLines = paper ? paper.passages.length - (atHeader ? 0 : 1) : 0;

  useEffect(() => {
    // After the shell has put the new screen at the top, bring the cited line into view.
    const frame = window.requestAnimationFrame(() => {
      document.querySelector('[data-cited="true"]')?.scrollIntoView?.({ block: "center" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [paperId, passageId]);

  // Back goes to where the chip was tapped. Opened from a link, there is no "back", so go to the summary.
  const back = () => {
    if (location.key === "default") navigate("/home");
    else navigate(-1);
  };

  return (
    <div className="space-y-4 px-4 pb-8 pt-3">
      <button
        type="button"
        onClick={back}
        className="-ml-2 inline-flex min-h-tap items-center gap-1 rounded-full px-2 text-sm font-medium hover:bg-surface-sunk"
      >
        <ChevronLeft aria-hidden="true" className="size-5" strokeWidth={1.75} />
        Back
      </button>

      <header>
        <h1 className="text-xl font-medium">Where this came from</h1>
        {found && <p className="mt-1 text-sm text-ink-muted">The highlighted line, as written on the paper.</p>}
      </header>

      {found && paper ? (
        <PaperView
          paper={paper}
          highlightPassageId={atHeader ? undefined : passageId}
          highlightSource={atHeader}
          citedOnly={!whole}
          headingLevel={2}
        />
      ) : (
        // The same words whatever the reason, and no title, so nothing is given away.
        <Card tone="soft">
          <p className="font-medium">This paper is not shared with you</p>
          <p className="mt-1 text-sm text-ink-muted">The patient chooses what each person sees.</p>
        </Card>
      )}

      {found && !whole && moreLines > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Button variant="secondary" size="sm" onClick={() => setWhole(true)}>
            See the whole paper
          </Button>
          <p className="text-xs text-ink-muted">{countOf(moreLines, "more line", "more lines")}</p>
        </div>
      )}
    </div>
  );
}
