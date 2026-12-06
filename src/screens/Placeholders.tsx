import type { ReactNode } from "react";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { SPACE_OWNER_ID, getPerson } from "../data/people";
import { useStory, useView } from "../state/story";
import { useInOwnSpace } from "../state/useInOwnSpace";

// Stand-in screens, so the shell can be seen working. They read through
// useView, so the viewer switch changes what they show.

function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-4 px-4 py-5">
      <h1 className="text-xl font-medium">{title}</h1>
      {children}
    </div>
  );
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
        <Button size="sm" className="mt-3 min-h-tap" onClick={() => actions.setSpace("stevie")}>
          Go to {owner.firstName}'s health
        </Button>
      </Card>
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
        <p className="font-medium">Connected records</p>
        <p className="mt-1 text-sm text-ink-muted">
          {view.isOwner
            ? "Only you can connect your accounts. None are connected yet."
            : `Only ${owner.firstName} can connect her accounts.`}
        </p>
      </Card>
    </Page>
  );
}
