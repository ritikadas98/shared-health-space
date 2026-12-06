import { SPACE_OWNER_ID } from "../data/people";
import { useStory } from "./story";

/** True when the helper is looking at her own space, which is empty in this prototype. */
export function useInOwnSpace(): boolean {
  const { state } = useStory();
  return state.spaceId === "own" && state.viewerId !== SPACE_OWNER_ID;
}
