import { Camera, ChevronLeft, ChevronRight, File, FileText, Link2, Plus } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button } from "../components/Button";
import { CoverageLine } from "../components/CoverageLine";
import { NotShared } from "../components/NotShared";
import { RecordView } from "../components/RecordView";
import { countOf, formatDate } from "../lib/format";
import type { PaperId, PaperType } from "../lib/types";
import { useView } from "../state/story";
import { useInOwnSpace } from "../state/useInOwnSpace";
import { OwnSpace } from "./Placeholders";

// The Records tab: every record the viewer may see, and one record on its
// own. Both read through useView, so a record that is not shared is never
// listed and cannot be opened by typing its address.

const TITLE = "Records";

/** How each record came in, as a small mark. */
const TYPE_ICONS: Record<PaperType, LucideIcon> = {
  "portal record": Link2,
  PDF: FileText,
  photo: Camera,
  file: File,
};

/** The address of one record in the Records tab. */
// eslint-disable-next-line react-refresh/only-export-components
export function recordPath(paperId: PaperId): string {
  return `/records/${encodeURIComponent(paperId)}`;
}

/** The way back from a screen inside the Records tab. */
export function BackLink({ to, children }: { to: string; children: string }) {
  return (
    <Link to={to} className="-ml-2 inline-flex min-h-tap items-center gap-1 rounded-full px-2 text-sm font-medium hover:bg-surface-sunk">
      <ChevronLeft aria-hidden="true" className="size-5" strokeWidth={1.75} />
      {children}
    </Link>
  );
}

export function Records() {
  const view = useView();
  const navigate = useNavigate();
  if (useInOwnSpace()) return <OwnSpace title={TITLE} />;

  return (
    <div className="space-y-4 px-4 pb-8 pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-medium">{TITLE}</h1>
        <Button size="sm" className="min-h-tap" onClick={() => navigate("/records/add")}>
          <Plus aria-hidden="true" className="size-4" strokeWidth={2} />
          Add a record
        </Button>
      </div>

      {view.papers.length > 0 && (
        <ul aria-label="Records" className="divide-y divide-line rounded-card border border-line bg-surface">
          {view.papers.map((paper) => {
            const Icon = TYPE_ICONS[paper.type];
            return (
              <li key={paper.id}>
                <Link
                  to={recordPath(paper.id)}
                  data-record={paper.id}
                  className="flex min-h-tap items-center gap-3 px-4 py-3 -outline-offset-2 hover:bg-surface-soft"
                >
                  <Icon aria-hidden="true" className="size-4 shrink-0 text-ink-muted" strokeWidth={1.75} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{paper.title}</span>
                    <span className="block text-sm text-ink-muted">
                      {paper.source} · {formatDate(paper.date)}
                    </span>
                    {paper.passages.some((passage) => passage.unreadable) && (
                      <span className="block text-sm text-ink-muted">
                        {countOf(paper.passages.filter((passage) => passage.unreadable).length, "line", "lines")} could not be read
                      </span>
                    )}
                  </span>
                  <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-ink-muted" strokeWidth={1.75} />
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {/* What was read and what was not, in the same words as the summary. */}
      <CoverageLine coverage={view.coverage} />
    </div>
  );
}

/** One record, opened from the list. The same view a source opens. */
export function RecordPage() {
  const { paperId } = useParams();
  const view = useView();
  if (useInOwnSpace()) return <OwnSpace title={TITLE} />;
  const paper = view.papers.find((entry) => entry.id === paperId);

  return (
    <div className="space-y-4 px-4 pb-8 pt-3">
      <BackLink to="/records">{TITLE}</BackLink>
      {paper ? (
        <RecordView paper={paper} />
      ) : (
        <>
          <h1 className="text-xl font-medium">Record</h1>
          <NotShared />
        </>
      )}
    </div>
  );
}
