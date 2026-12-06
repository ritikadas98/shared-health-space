import { Camera, ChevronRight, FileUp, Forward, Link2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "../components/Button";
import { Sheet } from "../components/Sheet";
import { SPACE_OWNER_ID, getPerson } from "../data/people";
import { useStory } from "../state/story";
import { useInOwnSpace } from "../state/useInOwnSpace";
import { OwnSpace } from "./Placeholders";
import { BackLink } from "./Records";

// Screen 5: four ways to add a record. Front end only: nothing is uploaded
// and no record is added. Photo walks the one example, the handwritten
// prescription that is already in the space. File and forwarded PDF say so
// and offer the same example. Connected records belong to the patient's
// Accounts tab.

const TITLE = "Add a record";
const EXAMPLE_ROUTE = "/records/read";

const ROW = "flex min-h-tap w-full items-center gap-3 px-4 py-3 text-left -outline-offset-2 hover:bg-surface-soft";

function RowWords({ icon: Icon, label, line }: { icon: LucideIcon; label: string; line: string }) {
  return (
    <>
      <Icon aria-hidden="true" className="size-4 shrink-0 text-ink-muted" strokeWidth={1.75} />
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{label}</span>
        <span className="block text-sm font-normal text-ink-muted">{line}</span>
      </span>
      <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-ink-muted" strokeWidth={1.75} />
    </>
  );
}

export function AddRecord() {
  const { state } = useStory();
  const navigate = useNavigate();
  const inOwnSpace = useInOwnSpace();
  /** The way in that has no walk-through here, while its note is open. */
  const [noted, setNoted] = useState<"file" | "forwarded" | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  if (inOwnSpace) return <OwnSpace title={TITLE} />;

  const owner = getPerson(SPACE_OWNER_ID);
  const asOwner = state.viewerId === SPACE_OWNER_ID;
  const sheetWays: { id: "file" | "forwarded"; label: string; line: string; icon: LucideIcon }[] = [
    { id: "file", label: "File", line: "A PDF or image saved on this phone", icon: FileUp },
    { id: "forwarded", label: "Forwarded PDF", line: "From email, text or WhatsApp", icon: Forward },
  ];

  const close = () => {
    setNoted(null);
    opener.current?.focus();
  };

  return (
    <div className="space-y-4 px-4 pb-8 pt-3">
      <BackLink to="/records">Records</BackLink>
      <h1 className="text-xl font-medium">{TITLE}</h1>

      <ul aria-label="Ways to add a record" className="divide-y divide-line rounded-card border border-line bg-surface">
        <li>
          <Link to="/accounts" data-way="connected" className={`${ROW} rounded-t-card`}>
            <RowWords
              icon={Link2}
              label="Connected records"
              line={asOwner ? "From your accounts. Only you connect them." : `From ${owner.firstName}'s accounts. Only ${owner.firstName} connects them.`}
            />
          </Link>
        </li>
        <li>
          <Link to={EXAMPLE_ROUTE} data-way="photo" className={ROW}>
            <RowWords icon={Camera} label="Photo" line="Take a photo of a paper record" />
          </Link>
        </li>
        {sheetWays.map((way, index) => (
          <li key={way.id}>
            <button
              type="button"
              data-way={way.id}
              aria-haspopup="dialog"
              onClick={(event) => {
                opener.current = event.currentTarget;
                setNoted(way.id);
              }}
              className={`${ROW} ${index === sheetWays.length - 1 ? "rounded-b-card" : ""}`}
            >
              <RowWords icon={way.icon} label={way.label} line={way.line} />
            </button>
          </li>
        ))}
      </ul>

      <p className="px-1 text-xs text-ink-muted">Nothing uploads in this prototype. Photo walks one example.</p>

      {noted && (
        <Sheet
          title="This prototype walks one example"
          body={`${noted === "file" ? "A file" : "A forwarded PDF"} is read the same way as a photo. The photo example shows each step.`}
          onClose={close}
        >
          <div className="mt-5 flex flex-col gap-1">
            <Button data-keep="true" onClick={() => navigate(EXAMPLE_ROUTE)}>
              See the photo example
            </Button>
            <Button variant="ghost" size="sm" className="min-h-tap text-ink-muted" onClick={close}>
              Close
            </Button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
