import { Card } from "./Card";

/** Shown for a record the viewer may not see. The same words whatever the reason, and no title, so nothing is given away. */
export function NotShared() {
  return (
    <Card tone="soft">
      <p className="font-medium">This record is not shared with you</p>
      <p className="mt-1 text-sm text-ink-muted">The patient chooses what each person sees.</p>
    </Card>
  );
}
