import { describe, expect, it } from "vitest";
import { TOUR_LENGTH } from "../src/content/tour";
import { initialStory, loadStory, saveStory, storyReducer } from "../src/state/storyReducer";

function memoryStorage() {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
}

describe("story state", () => {
  it("starts as Clara, not yet accepted, explain mode on, no tour", () => {
    const state = initialStory();
    expect(state.viewerId).toBe("clara");
    expect(state.accepted).toBe(false);
    expect(state.explainMode).toBe(true);
    expect(state.tourStep).toBeNull();
    expect(state.sharing.byPerson.clara?.["mental-health"]).toBe(false);
    expect(state.sharing.byPerson.clara?.medicines).toBe(true);
  });

  it("hides and shows a paper without repeating it", () => {
    let state = initialStory();
    state = storyReducer(state, { type: "set-paper-hidden", paperId: "therapy-note", hidden: true });
    state = storyReducer(state, { type: "set-paper-hidden", paperId: "therapy-note", hidden: true });
    expect(state.sharing.hiddenPaperIds).toEqual(["therapy-note"]);
    state = storyReducer(state, { type: "set-paper-hidden", paperId: "therapy-note", hidden: false });
    expect(state.sharing.hiddenPaperIds).toEqual([]);
  });

  it("changes one sharing choice and leaves the given state untouched", () => {
    const before = initialStory();
    const after = storyReducer(before, { type: "set-sharing", personId: "sam", recordType: "labs", shared: false });
    expect(after.sharing.byPerson.sam?.labs).toBe(false);
    expect(before.sharing.byPerson.sam?.labs).toBe(true);
    expect(after.sharing.byPerson.clara?.labs).toBe(true);
  });

  it("removes a person from the space", () => {
    const state = storyReducer(initialStory(), { type: "remove-person", personId: "sam" });
    expect(state.sharing.byPerson.sam).toBeUndefined();
    expect(state.sharing.byPerson.clara).toBeDefined();
  });

  it("keeps the tour step between 1 and the last step", () => {
    const state = initialStory();
    expect(storyReducer(state, { type: "set-tour-step", step: 0 }).tourStep).toBe(1);
    expect(storyReducer(state, { type: "set-tour-step", step: 99 }).tourStep).toBe(TOUR_LENGTH);
    expect(storyReducer(state, { type: "set-tour-step", step: null }).tourStep).toBeNull();
  });

  it("puts Stevie in the shared space when the viewer changes", () => {
    let state = storyReducer(initialStory(), { type: "set-space", spaceId: "own" });
    expect(state.spaceId).toBe("own");
    state = storyReducer(state, { type: "set-viewer", viewerId: "stevie" });
    expect(state.spaceId).toBe("stevie");
  });

  it("moves the invite from sent to opened, and only in that order", () => {
    let state = initialStory();
    expect(state.invite).toBe("not-sent");
    expect(storyReducer(state, { type: "open-invite" }).invite).toBe("not-sent");
    state = storyReducer(state, { type: "send-invite" });
    expect(state.invite).toBe("sent");
    state = storyReducer(state, { type: "open-invite" });
    expect(state.invite).toBe("opened");
    expect(storyReducer(state, { type: "send-invite" }).invite).toBe("opened");
    expect(state.accepted).toBe(false);
    state = storyReducer(state, { type: "accept" });
    expect(state.accepted).toBe(true);
  });

  it("restart resets the story but keeps the explain mode setting", () => {
    let state = initialStory();
    state = storyReducer(state, { type: "accept" });
    state = storyReducer(state, { type: "set-viewer", viewerId: "stevie" });
    state = storyReducer(state, { type: "give-feedback", targetId: "summary", value: "bad" });
    state = storyReducer(state, { type: "set-explain-mode", on: false });
    state = storyReducer(state, { type: "restart" });
    expect(state).toEqual({ ...initialStory(), explainMode: false });
  });

  it("saves and loads through storage", () => {
    const storage = memoryStorage();
    let state = storyReducer(initialStory(), { type: "accept" });
    state = storyReducer(state, { type: "set-tour-step", step: 3 });
    saveStory(storage, state);
    expect(loadStory(storage)).toEqual(state);
  });

  it("falls back to the start when the saved story is broken", () => {
    const storage = memoryStorage();
    storage.setItem("shared-health-space.story.v1", "{not json");
    expect(loadStory(storage)).toEqual(initialStory());
    expect(loadStory(undefined)).toEqual(initialStory());
  });
});
