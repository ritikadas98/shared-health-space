import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { SPACE_OWNER_ID, getPerson } from "../data/people";
import { formatDate } from "../lib/format";
import { useStory, useView } from "../state/story";
import { useInOwnSpace } from "../state/useInOwnSpace";

// Stand-in screens, so the shell can be seen working. Tasks 4 to 10 replace
// each one with the real screen. They already read through useView, so the
// viewer switch changes what they show.

function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-4 px-4 py-5">
      <h1 className="text-xl font-medium">{title}</h1>
      {children}
    </div>
  );
}

function ComingNext({ children }: { children: ReactNode }) {
  return <p className="text-sm text-ink-muted">{children}</p>;
}

/** Clara's own space. The story is about Stevie's, so this one stays empty. */
export function OwnSpace({ title }: { title: string }) {
  const { actions } = useStory();
  const owner = getPerson(SPACE_OWNER_ID);
  return (
    <Page title={title}>
      <Card tone="soft">
        <p className="font-medium">Nothing here yet</p>
        <p className="mt-1 text-sm text-ink-muted">
          Your own space is empty in this prototype. The story happens in {owner.firstName}'s health.
        </p>
        <Button size="sm" className="mt-3" onClick={() => actions.setSpace("stevie")}>
          Go to {owner.firstName}'s health
        </Button>
      </Card>
    </Page>
  );
}

/** A screen a later task builds. It names itself and leads back, so there is no dead end. */
function HomeSubPlaceholder({ title, note }: { title: string; note: string }) {
  return (
    <Page title={title}>
      <ComingNext>{note}</ComingNext>
      <Link
        to="/home"
        className="inline-flex min-h-tap items-center gap-1 rounded-full border border-line-strong bg-surface px-4 text-sm font-medium hover:bg-surface-soft"
      >
        <ChevronLeft aria-hidden="true" className="size-4" strokeWidth={2} />
        Back to the summary
      </Link>
    </Page>
  );
}

export function ChangesPlaceholder() {
  return <HomeSubPlaceholder title="What changed" note="Changes since you last looked are built in a later step." />;
}

export function ChatsPlaceholder() {
  if (useInOwnSpace()) return <OwnSpace title="Chats" />;
  return (
    <Page title="Chats">
      <Card tone="soft">
        <p className="font-medium">Ask a follow-up</p>
        <p className="mt-1 text-sm text-ink-muted">Preset questions about the papers will sit here.</p>
      </Card>
      <ComingNext>This screen is built in a later step.</ComingNext>
    </Page>
  );
}

export function RecordsPlaceholder() {
  const view = useView();
  if (useInOwnSpace()) return <OwnSpace title="Records" />;
  return (
    <Page title="Records">
      <ul className="divide-y divide-line rounded-card border border-line bg-surface">
        {view.papers.map((paper) => (
          <li key={paper.id} className="px-4 py-3">
            <p className="font-medium">{paper.title}</p>
            <p className="text-sm text-ink-muted">
              {paper.source} · {formatDate(paper.date)}
            </p>
          </li>
        ))}
      </ul>
      <ComingNext>Adding a paper and reading it are built in a later step.</ComingNext>
    </Page>
  );
}

export function AccountsPlaceholder() {
  const view = useView();
  const owner = getPerson(SPACE_OWNER_ID);
  if (useInOwnSpace()) return <OwnSpace title="Accounts" />;
  return (
    <Page title="Accounts">
      <Card tone="soft">
        <p className="font-medium">Automatic records</p>
        <p className="mt-1 text-sm text-ink-muted">
          {view.isOwner
            ? "Only you can connect your accounts. None are connected yet."
            : `Only ${owner.firstName} can connect her accounts.`}
        </p>
      </Card>
      <ComingNext>This screen is built in a later step.</ComingNext>
    </Page>
  );
}
