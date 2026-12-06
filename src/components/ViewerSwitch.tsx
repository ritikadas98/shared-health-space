import { useId } from "react";
import { getPerson } from "../data/people";
import { useStory } from "../state/story";
import type { ViewerId } from "../state/storyReducer";

const VIEWERS: { id: ViewerId; note: string }[] = [
  { id: "clara", note: "The helper" },
  { id: "stevie", note: "The patient" },
];

/** Switches whose eyes the app is seen through. Two radio buttons, drawn as one control. */
export function ViewerSwitch() {
  const { state, actions } = useStory();
  const name = useId();

  return (
    <fieldset>
      <legend className="text-sm font-medium text-ink">View as</legend>
      <div className="mt-2 grid grid-cols-2 gap-1 rounded-2xl bg-surface-sunk p-1 tight:grid-cols-1">
        {VIEWERS.map((viewer) => (
          <label key={viewer.id} className="cursor-pointer">
            <input
              type="radio"
              name={name}
              value={viewer.id}
              checked={state.viewerId === viewer.id}
              onChange={() => actions.setViewer(viewer.id)}
              className="peer sr-only"
            />
            <span className="flex flex-col items-center rounded-xl px-3 py-1.5 text-sm text-ink-muted transition-colors peer-checked:bg-surface peer-checked:text-ink peer-checked:shadow-page peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink">
              <span className="font-medium">{getPerson(viewer.id).firstName}</span>
              <span className="text-xs">{viewer.note}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
