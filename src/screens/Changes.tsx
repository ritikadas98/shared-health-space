import { Chips } from "../components/Chips";
import { CoverageLine } from "../components/CoverageLine";
import { SPACE_OWNER_ID, getPerson } from "../data/people";
import { buildChanges } from "../lib/changes";
import { formatDate } from "../lib/format";
import { useView } from "../state/story";
import { useInOwnSpace } from "../state/useInOwnSpace";
import { OwnSpace } from "./Placeholders";
import { BackLink } from "./Records";

// Screen 12: what changed since you last looked. Every line is worked out
// from the view by changes.ts and opens its record at the cited line. The
// numbers are shown as the record has them, with no reading of them.

const TITLE = "What changed";

export function Changes() {
  const view = useView();
  if (useInOwnSpace()) return <OwnSpace title={TITLE} />;

  const owner = getPerson(SPACE_OWNER_ID);
  const groups = buildChanges(view);

  return (
    <div className="space-y-4 px-4 pb-8 pt-3">
      <BackLink to="/home">Back to the summary</BackLink>
      <header>
        <h1 className="text-xl font-medium">{TITLE}</h1>
        <p className="mt-1 text-sm text-ink-muted">
          {groups.length > 0
            ? "Since you last looked."
            : `No changes to show. We only compare records that were added and could be read.${view.isOwner ? "" : ` ${owner.firstName} may keep some private.`}`}
        </p>
      </header>

      {groups.length > 0 && (
        <ul className="divide-y divide-line rounded-card border border-line bg-surface px-4 shadow-card">
          {groups.map(({ paper, rows }) => (
            <li key={paper.id} data-record={paper.id} className="py-3">
              <h2 className="text-sm font-medium text-ink-muted">
                {paper.title}, {formatDate(paper.date)}
              </h2>
              <ul>
                {rows.map((row) => (
                  <li key={row.key}>
                    <Chips row={row.text} cites={row.cites} about={row.text} showName={false} />
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}

      <CoverageLine coverage={view.coverage} />
    </div>
  );
}
