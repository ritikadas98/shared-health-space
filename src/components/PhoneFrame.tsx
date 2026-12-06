import type { CSSProperties, ReactNode } from "react";
import { useStory } from "../state/story";
import type { PersonId } from "../lib/types";

/**
 * The screen's wash for each phone. Prototype only: the story moves between
 * Clara's phone and Stevie's, and a change of colour makes the switch plain at
 * a glance. Very light, so every text colour keeps its contrast.
 */
const WASH: Record<PersonId, string> = {
  stevie: "#fdf2ea", // soft peach
  clara: "#eff5ee", // sage
  sam: "#f4f1fb", // lavender
};

/**
 * On a laptop, a phone-sized frame around the app. Under 900 px it adds
 * nothing, and the app fills the screen.
 */
export function PhoneFrame({ children }: { children: ReactNode }) {
  const { state } = useStory();
  const style = { "--canvas": WASH[state.viewerId] } as CSSProperties;
  return (
    <div className="h-dvh lap:box-content lap:h-phone-h lap:max-h-[calc(100dvh-4rem)] lap:w-phone-w lap:rounded-frame lap:border-8 lap:border-ink lap:shadow-frame">
      <div
        data-phone-of={state.viewerId}
        style={style}
        className="relative h-full overflow-hidden bg-canvas [container:phone/inline-size] transition-colors duration-500 motion-reduce:transition-none lap:rounded-screen"
      >
        {children}
      </div>
    </div>
  );
}
