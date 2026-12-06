import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { PEOPLE, SPACE_OWNER_ID, SPACE_STARTER_ID, getPerson } from "../data/people";
import { personColor } from "../lib/personColor";
import { peopleInSpace } from "../lib/space";
import type { Person } from "../lib/types";
import { useStory } from "../state/story";
import type { SpaceId } from "../state/storyReducer";
import { AvatarStack } from "./Avatar";

/** `owner` is whose space it is. The switcher takes that person's colour. */
type SpaceOption = { id: SpaceId; label: string; owner: Person; people: Person[]; pending?: boolean };

/** Shown on the shared space until the patient accepts the invite. */
function PendingHint() {
  return (
    <span className="shrink-0 whitespace-nowrap rounded-full bg-surface/70 px-1.5 py-0.5 text-2xs font-medium text-ink">
      Invite pending
    </span>
  );
}

/**
 * The space switcher: "My health" and "Stevie's health", with the people in
 * each space as small avatars. A menu button, following the WAI-ARIA pattern.
 */
export function SpaceSwitcher() {
  const { state, actions } = useStory();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const owner = getPerson(SPACE_OWNER_ID);
  const viewer = getPerson(state.viewerId);
  // Only people who are really in the space. Before she accepts, that is the helper alone.
  const inSharedSpace = peopleInSpace({
    people: PEOPLE,
    ownerId: SPACE_OWNER_ID,
    starterId: SPACE_STARTER_ID,
    accepted: state.accepted,
    sharing: state.sharing,
  });
  const pending = !state.accepted;

  const options: SpaceOption[] =
    state.viewerId === SPACE_OWNER_ID
      ? [{ id: "stevie", label: "My health", owner, people: inSharedSpace, pending }]
      : [
          { id: "stevie", label: `${owner.firstName}'s health`, owner, people: inSharedSpace, pending },
          { id: "own", label: "My health", owner: viewer, people: [viewer] },
        ];
  const current = options.find((option) => option.id === state.spaceId) ?? options[0];

  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !buttonRef.current?.contains(target)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  if (!current) return null;
  const ownerColor = personColor(current.owner.id);
  // The owner's colour, with a hairline of the same hue so the pill holds its edge on white.
  const tint = `border ${ownerColor.border} ${ownerColor.fill}`;

  // With one space there is nothing to switch, so it is a plain title.
  if (options.length === 1) {
    return (
      <div className={`ml-1 flex min-h-9 min-w-0 items-center gap-2 rounded-full pl-3 pr-2 tight:flex-1 tight:basis-28 ${tint}`}>
        <span className="min-w-0 text-left text-lg font-medium">{current.label}</span>
        <AvatarStack people={current.people} />
        {current.pending && <PendingHint />}
      </div>
    );
  }

  const close = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  };

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = [...(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? [])];
    const index = items.indexOf(document.activeElement as HTMLElement);
    const focusAt = (next: number) => items[(next + items.length) % items.length]?.focus();
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        focusAt(index + 1);
        break;
      case "ArrowUp":
        event.preventDefault();
        focusAt(index - 1);
        break;
      case "Home":
        event.preventDefault();
        focusAt(0);
        break;
      case "End":
        event.preventDefault();
        focusAt(items.length - 1);
        break;
      case "Escape":
        event.preventDefault();
        close(true);
        break;
      case "Tab":
        setOpen(false);
        break;
    }
  };

  return (
    <div className="relative min-w-0 tight:flex-1 tight:basis-28">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setOpen(true);
          }
        }}
        className={`ml-1 flex min-h-tap max-w-full items-center gap-2 rounded-full pl-3.5 pr-2.5 transition-shadow hover:shadow-[inset_0_0_0_1px_theme(colors.line.strong)] aria-expanded:shadow-[inset_0_0_0_1px_theme(colors.line.strong)] ${tint}`}
      >
        <span className="sr-only">Space: </span>
        <span className="min-w-0 text-left text-lg font-medium">{current.label}</span>
        <AvatarStack people={current.people} />
        {current.pending && <PendingHint />}
        <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-ink" strokeWidth={2} />
      </button>

      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label="Choose a space"
          onKeyDown={onMenuKeyDown}
          className="absolute left-0 top-full z-20 mt-1 w-72 max-w-[calc(100cqw-1rem)] rounded-card border border-line bg-surface p-1.5 shadow-pop"
        >
          {options.map((option) => {
            const selected = option.id === current.id;
            return (
              <button
                key={option.id}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                tabIndex={-1}
                onClick={() => {
                  actions.setSpace(option.id);
                  close(true);
                }}
                className="flex min-h-tap w-full items-center gap-2 rounded-xl px-2.5 text-left tight:flex-wrap -outline-offset-2 hover:bg-surface-soft focus-visible:bg-surface-soft"
              >
                <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full ${personColor(option.owner.id).fill} ring-1 ring-inset ring-ink/15`} />
                <span className="min-w-0 flex-1 text-base">{option.label}</span>
                {option.pending && <PendingHint />}
                <AvatarStack people={option.people} />
                <Check
                  aria-hidden="true"
                  className={`size-4 shrink-0 ${selected ? "text-ink" : "invisible"}`}
                  strokeWidth={2.25}
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
