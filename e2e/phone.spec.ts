import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { TOUR_RECAP_ROUTE, TOUR_STEPS } from "../src/content/tour";
import { PAPER_IDS } from "../src/data/papers";
import { ROUTES, STORY_KEY, VIEWERS, expectNoBlockingAxeIssues, settle } from "./helpers";

// The phone stress test. Every route and every sheet as a touch device, as
// Clara and as Stevie: a phone, a small phone, a phone on its side, and text
// at 200%. Nothing scrolls sideways, nothing is cut off or sits on top of
// something else, every tap target is big enough, a screen reader gets the
// headings and names in order, sheets hold focus, and motion can be turned off.

type Viewer = (typeof VIEWERS)[number];
type Story = Record<string, unknown>;

const NUDGE_KEY = "shs-menu-nudge-done";

const SETUPS = [
  { name: "390 x 844", viewport: { width: 390, height: 844 }, textZoom: false, axe: false },
  { name: "320 x 640", viewport: { width: 320, height: 640 }, textZoom: false, axe: true },
  { name: "844 x 390, on its side", viewport: { width: 844, height: 390 }, textZoom: false, axe: false },
  { name: "390 x 844 with text at 200%", viewport: { width: 390, height: 844 }, textZoom: true, axe: true },
  { name: "320 x 640 with text at 200%", viewport: { width: 320, height: 640 }, textZoom: true, axe: true },
];

/**
 * Text at 200%, the way a phone's text size setting does it: the root font
 * size doubles. Every size in the app is in rem, so the words and the things
 * that hold them grow together, and the screen stays as wide as it was.
 */
async function doubleTheText(page: Page) {
  await page.addInitScript(() => {
    const apply = () => {
      document.documentElement.style.fontSize = "200%";
    };
    if (document.documentElement) apply();
    else {
      const observer = new MutationObserver(() => {
        if (!document.documentElement) return;
        apply();
        observer.disconnect();
      });
      observer.observe(document, { childList: true });
    }
  });
}

/** Opens a route with the story at a given point. Each call starts the session again. */
async function openAt(page: Page, hash: string, story: Story, nudge = false) {
  await page.goto(`./#${hash}`);
  await page.evaluate(
    ([storyKey, value, nudgeKey, nudgeDone]) => {
      window.sessionStorage.clear();
      window.sessionStorage.setItem(storyKey, value);
      if (nudgeDone) window.sessionStorage.setItem(nudgeKey, "1");
    },
    [STORY_KEY, JSON.stringify(story), NUDGE_KEY, !nudge] as const,
  );
  await page.reload();
  await settle(page);
}

type Scene = {
  name: string;
  route: string;
  story?: Story;
  /** Taps that bring the screen to the state to check. */
  act?: (page: Page) => Promise<void>;
};

type SheetScene = Scene & {
  /** What is tapped to open the sheet. Focus returns to it. */
  opener: (page: Page) => Locator;
  /** The sheet's spoken name. */
  sheet: string | RegExp;
  /** Where focus goes on closing, when what opened the sheet is gone by then. */
  returnsTo?: (page: Page) => Locator;
};

const main = (page: Page) => page.getByRole("main");

async function openFolds(page: Page) {
  const folds = main(page).locator('button[aria-expanded="false"]');
  for (let left = await folds.count(); left > 0; left -= 1) await folds.first().tap();
  await settle(page);
}

function screens(viewer: Viewer): Scene[] {
  const story = viewer.story;
  const asStevie = viewer.name === "Stevie";
  const scenes: Scene[] = ROUTES.map((route) => ({ name: route, route }));
  scenes.push(
    { name: "/preview", route: "/preview" },
    { name: "/home with every section open", route: "/home", act: openFolds },
    {
      name: "/chats with two replies",
      route: "/chats",
      act: async (page) => {
        const questions = main(page).getByRole("list", { name: "Questions to pick" }).getByRole("button");
        await questions.first().tap();
        await expect(main(page).locator("[data-reply]")).toHaveCount(1);
        await questions.first().tap();
        await expect(main(page).locator("[data-reply]")).toHaveCount(2);
      },
    },
    { name: "/people/sharing with both lists open", route: "/people/sharing", act: openFolds },
    { name: "the tour's recap", route: TOUR_RECAP_ROUTE, story: { ...story, tourStep: TOUR_STEPS.length } },
  );
  // The tour bar on each of its six steps.
  TOUR_STEPS.forEach((step, index) => {
    const before = index < 2 ? (asStevie ? { viewerId: "stevie", invite: "opened" } : {}) : story;
    scenes.push({ name: `tour step ${index + 1}, ${step.route}`, route: step.route, story: { ...before, tourStep: index + 1 } });
  });
  if (asStevie) {
    scenes.push(
      { name: "the therapy note", route: `/records/${PAPER_IDS.therapyNote}` },
      {
        name: "/people/two-views with sertraline hidden",
        route: "/people/two-views",
        act: async (page) => {
          await main(page).getByRole("button", { name: "Hide sertraline from Clara and Sam" }).tap();
          await page.getByRole("dialog").getByRole("button", { name: "Hide it" }).tap();
          await expect(page.getByRole("dialog")).toHaveCount(0);
        },
      },
      { name: "tour step 2, accepted", route: "/people/invite", story: { ...story, tourStep: 2 } },
    );
  } else {
    scenes.push(
      { name: "tour step 2, link sent", route: "/people/invite", story: { invite: "sent", tourStep: 2 } },
      {
        name: "the space switcher open",
        route: "/home",
        act: async (page) => {
          await page.getByRole("button", { name: /^Space:/ }).tap();
          await expect(page.getByRole("menu", { name: "Choose a space" })).toBeVisible();
        },
      },
      {
        name: "/home in her own space",
        route: "/home",
        story: { ...story, spaceId: "own" },
      },
    );
  }
  return scenes;
}

function sheets(viewer: Viewer): SheetScene[] {
  const menuButton = (page: Page) => page.getByRole("button", { name: "Menu", exact: true });
  const scenes: SheetScene[] = [
    {
      name: "the source picker",
      route: "/home",
      act: async (page) => {
        await main(page).getByRole("button", { name: /^Prescribed medicines/ }).tap();
      },
      opener: (page) => main(page).getByRole("button", { name: /^Sources for .*: \d records$/ }).first(),
      sheet: /records say this/,
    },
    {
      name: "What was wrong? on the summary",
      route: "/home",
      opener: (page) => main(page).getByRole("button", { name: "Bad response" }).first(),
      sheet: "What was wrong?",
    },
    {
      name: "What was wrong? on a reply",
      route: "/chats",
      act: async (page) => {
        await main(page).getByRole("list", { name: "Questions to pick" }).getByRole("button").first().tap();
        await expect(main(page).locator("[data-reply]")).toBeVisible();
      },
      opener: (page) => main(page).getByRole("button", { name: "Bad response" }).first(),
      sheet: "What was wrong?",
    },
    { name: "the menu on /home", route: "/home", opener: menuButton, sheet: "Menu" },
    { name: "the menu on /people/two-views", route: "/people/two-views", opener: menuButton, sheet: "Menu" },
    {
      name: "the menu during the tour",
      route: "/home",
      story: { ...viewer.story, tourStep: 3 },
      opener: menuButton,
      sheet: "Menu",
    },
    {
      name: "add a record: File",
      route: "/records/add",
      opener: (page) => main(page).locator('[data-way="file"]'),
      sheet: "This prototype walks one example",
    },
    {
      name: "add a record: Forwarded PDF",
      route: "/records/add",
      opener: (page) => main(page).locator('[data-way="forwarded"]'),
      sheet: "This prototype walks one example",
    },
  ];
  if (viewer.name === "Stevie") {
    const clara = (page: Page) => main(page).getByRole("button", { name: /^Clara/ });
    scenes.push(
      { name: "What Clara sees", route: "/people/sharing", opener: clara, sheet: "What Clara sees" },
      {
        name: "What Clara sees, choosing",
        route: "/people/sharing",
        act: async (page) => {
          await clara(page).tap();
          await page.getByRole("dialog").getByText("Choose myself").tap();
          await page.keyboard.press("Escape");
          await expect(page.getByRole("dialog")).toHaveCount(0);
        },
        opener: clara,
        sheet: "What Clara sees",
      },
      {
        name: "Remove Clara?",
        route: "/people/sharing",
        act: async (page) => {
          await clara(page).tap();
          await expect(page.getByRole("dialog", { name: "What Clara sees" })).toBeVisible();
          await settle(page);
        },
        opener: (page) => page.getByRole("dialog").getByRole("button", { name: "Remove Clara" }),
        sheet: "Remove Clara?",
        // This sheet takes the place of the one that opened it, so focus goes back to the row.
        returnsTo: clara,
      },
      {
        name: "hide metoprolol",
        route: "/people/sharing",
        act: openFolds,
        opener: (page) => main(page).getByRole("button", { name: "Hide metoprolol" }),
        sheet: /./,
      },
      {
        name: "two views: hide sertraline",
        route: "/people/two-views",
        opener: (page) => main(page).getByRole("button", { name: "Hide sertraline from Clara and Sam" }),
        sheet: "Hide sertraline from others?",
      },
    );
  }
  return scenes;
}

type Finding = { check: string; what: string };
type Audit = { findings: Finding[]; small: string[] };

/**
 * Runs in the page. Looks at the top layer only: an open sheet, an open
 * menu, or the screen. Checks sideways scroll, anything cut off sideways or
 * clipped, tap targets that overlap or sit under something, and target size.
 */
function auditInPage(): Audit {
  const findings: Finding[] = [];
  const small: string[] = [];
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  type Box = { l: number; r: number; t: number; b: number };

  const say = (el: Element) =>
    `${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 50)}"`;
  const dialogs = [...document.querySelectorAll('[role="dialog"][aria-modal="true"]')];
  const layer = dialogs[dialogs.length - 1] ?? document.querySelector('[role="menu"]') ?? document.body;
  const drawn = (el: Element) => el.checkVisibility({ visibilityProperty: true }) && !el.closest("[inert]") && el.getClientRects().length > 0;
  const shown = (el: Element) => drawn(el) && !el.closest('[aria-hidden="true"]');
  const boxOf = (el: Element): Box => {
    const rect = el.getBoundingClientRect();
    return { l: rect.left, r: rect.right, t: rect.top, b: rect.bottom };
  };
  const tiny = (box: Box) => box.r - box.l <= 1 && box.b - box.t <= 1;
  /** The part of the screen an element can show in: the viewport, cut down by every clipping parent. */
  const windowOf = (el: Element): Box => {
    const win = { l: 0, r: vw, t: 0, b: vh };
    for (let parent = el.parentElement; parent; parent = parent.parentElement) {
      const style = getComputedStyle(parent);
      const box = boxOf(parent);
      if (style.overflowX !== "visible") {
        win.l = Math.max(win.l, box.l);
        win.r = Math.min(win.r, box.r);
      }
      if (style.overflowY !== "visible") {
        win.t = Math.max(win.t, box.t);
        win.b = Math.min(win.b, box.b);
      }
    }
    return win;
  };
  const scrollerOf = (el: Element): Element | null => {
    for (let parent = el.parentElement; parent; parent = parent.parentElement) {
      if (/auto|scroll/.test(getComputedStyle(parent).overflowY)) return parent;
    }
    return null;
  };
  /** A bar that stays put while the screen scrolls under it, such as the card buttons. */
  const stuck = (el: Element): boolean => {
    for (let at: Element | null = el; at && at !== layer; at = at.parentElement) {
      if (/sticky|fixed/.test(getComputedStyle(at).position)) return true;
    }
    return false;
  };
  const cross = (a: Box, b: Box, slack = 1) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > slack && Math.min(a.b, b.b) - Math.max(a.t, b.t) > slack;

  // Sideways scroll: the page, and every scrolling part of the top layer.
  const scrollers: Element[] = [document.documentElement, document.body, ...document.querySelectorAll("main")];
  for (const el of [layer, ...layer.querySelectorAll("*")]) {
    if (/auto|scroll/.test(getComputedStyle(el).overflowY)) scrollers.push(el);
  }
  for (const el of new Set(scrollers)) {
    if (el.scrollWidth > el.clientWidth + 1) {
      findings.push({ check: "sideways scroll", what: `${el.tagName.toLowerCase()} is ${el.scrollWidth} wide in ${el.clientWidth}` });
    }
  }

  // Tap targets. A hidden radio is tapped through the label drawn around it.
  const TARGETS = 'a[href], button, input:not([type="hidden"]), textarea, select, summary, [role="switch"], [role="menuitemradio"]';
  const seen = new Set<Element>();
  const targets: { el: Element; box: Box; win: Box; scroller: Element | null; stuck: boolean }[] = [];
  for (const control of layer.querySelectorAll(TARGETS)) {
    if (!shown(control)) continue;
    const el = tiny(boxOf(control)) ? (control.closest("label") ?? control) : control;
    if (seen.has(el) || tiny(boxOf(el))) continue;
    seen.add(el);
    targets.push({ el, box: boxOf(el), win: windowOf(el), scroller: scrollerOf(el), stuck: stuck(el) });
  }
  const inView = (target: (typeof targets)[number]): Box => ({
    l: Math.max(target.box.l, target.win.l),
    r: Math.min(target.box.r, target.win.r),
    t: Math.max(target.box.t, target.win.t),
    b: Math.min(target.box.b, target.win.b),
  });

  for (const target of targets) {
    const { el, box, win } = target;
    if (box.l < win.l - 0.5 || box.r > win.r + 0.5) {
      findings.push({ check: "cut off sideways", what: `${say(el)} spans ${Math.round(box.l)} to ${Math.round(box.r)} in ${Math.round(win.l)} to ${Math.round(win.r)}` });
    }
    // Under something else: the middle of the part on show must belong to the target.
    const part = inView(target);
    if (part.r - part.l > 2 && part.b - part.t > 2) {
      const top = document.elementFromPoint((part.l + part.r) / 2, (part.t + part.b) / 2);
      // The screen scrolls under a bar that stays put. The end of the page is checked apart.
      if (top && !el.contains(top) && !top.contains(el) && (target.stuck || !stuck(top))) {
        findings.push({ check: "covered", what: `${say(el)} is under ${say(top)}` });
      }
    }
  }
  for (let i = 0; i < targets.length; i += 1) {
    for (let j = i + 1; j < targets.length; j += 1) {
      const a = targets[i]!;
      const b = targets[j]!;
      if (a.el.contains(b.el) || b.el.contains(a.el) || a.stuck !== b.stuck) continue;
      // In one scrolling part the whole length is compared. Across parts, only what is on show.
      const same = a.scroller === b.scroller;
      const boxA = same ? a.box : inView(a);
      const boxB = same ? b.box : inView(b);
      if (cross(boxA, boxB)) findings.push({ check: "overlap", what: `${say(a.el)} and ${say(b.el)}` });
    }
  }

  // Target size. 44 by 44 is the aim. WCAG 2.2 asks for 24 by 24, or room around a smaller one.
  for (const target of targets) {
    const { el, box } = target;
    const width = box.r - box.l;
    const height = box.b - box.t;
    if (width >= 43.5 && height >= 43.5) continue;
    const display = getComputedStyle(el).display;
    const inSentence =
      display.startsWith("inline") &&
      [...(el.parentElement?.childNodes ?? [])].some((node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim().length > 1);
    const cx = (box.l + box.r) / 2;
    const cy = (box.t + box.b) / 2;
    const others = targets.filter((other) => other !== target && other.scroller === target.scroller && !other.el.contains(el) && !el.contains(other.el));
    const grown = (size: number): Box => ({
      l: Math.min(box.l, cx - size / 2),
      r: Math.max(box.r, cx + size / 2),
      t: Math.min(box.t, cy - size / 2),
      b: Math.max(box.b, cy + size / 2),
    });
    const roomFor = (size: number) => others.every((other) => !cross(grown(size), other.box, 0.5));
    const size = `${Math.round(width)} x ${Math.round(height)}`;
    if ((width < 23.5 || height < 23.5) && !inSentence && !roomFor(24)) {
      findings.push({ check: "target under 24 px", what: `${say(el)} is ${size}` });
    } else if (!inSentence && !roomFor(44)) {
      findings.push({ check: "target under 44 px with no room around it", what: `${say(el)} is ${size}` });
    } else {
      small.push(`${say(el)} is ${size}${inSentence ? ", in a sentence" : ", with 44 px of room"}`);
    }
  }

  /** True when words in the element's own flow run past its sides. A badge placed on its corner does not count. */
  const spills = (el: Element, box: Box): boolean => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if ((node.textContent ?? "").trim() === "") continue;
      let placed = false;
      for (let at = node.parentElement; at && at !== el; at = at.parentElement) {
        if (getComputedStyle(at).position === "absolute") placed = true;
      }
      if (placed) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) if (rect.left < box.l - 1 || rect.right > box.r + 1) return true;
    }
    return false;
  };

  // Clipped words. Anything that hides its overflow must hold all of its text.
  const MATTERS = "h1, h2, h3, h4, button, a, label, legend, summary, [role='switch'], [role='menuitemradio']";
  for (const el of layer.querySelectorAll<HTMLElement>("*")) {
    if (!(el instanceof HTMLElement) || !drawn(el)) continue;
    if ((el.textContent ?? "").trim() === "") continue;
    const box = boxOf(el);
    if (tiny(box)) continue;
    const style = getComputedStyle(el);
    if (el.clientWidth === 0) continue;
    const hidesX = /hidden|clip/.test(style.overflowX);
    const hidesY = /hidden|clip/.test(style.overflowY);
    const wide = el.scrollWidth > el.clientWidth + 1;
    const tall = el.scrollHeight > el.clientHeight + 1;
    if ((hidesX && wide) || (hidesY && tall)) {
      findings.push({ check: "clipped", what: `${say(el)} holds ${el.scrollWidth} x ${el.scrollHeight} in ${el.clientWidth} x ${el.clientHeight}` });
    } else if (wide && style.overflowX === "visible" && el.matches(MATTERS) && spills(el, box)) {
      findings.push({ check: "spills out", what: `${say(el)} holds ${el.scrollWidth} in ${el.clientWidth}` });
    }
    // Words off the side of the screen, or off the side of what clips them.
    const ownWords = [...el.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim() !== "");
    if (ownWords) {
      const win = windowOf(el);
      if (box.l < win.l - 1 || box.r > win.r + 1) {
        findings.push({ check: "words cut off sideways", what: `${say(el)} spans ${Math.round(box.l)} to ${Math.round(box.r)} in ${Math.round(win.l)} to ${Math.round(win.r)}` });
      }
    }
  }

  // Sheets: a dialog with a name, marked modal.
  for (const dialog of document.querySelectorAll('[role="dialog"]')) {
    const named =
      (dialog.getAttribute("aria-label") ?? "").trim() !== "" ||
      (dialog.getAttribute("aria-labelledby") ?? "")
        .split(/\s+/)
        .some((id) => (document.getElementById(id)?.textContent ?? "").trim() !== "");
    if (!named) findings.push({ check: "sheet", what: "a dialog has no name" });
    if (dialog.getAttribute("aria-modal") !== "true") findings.push({ check: "sheet", what: `${say(dialog)} is not marked modal` });
  }
  return { findings, small };
}

/**
 * Runs in the page, on a screen with no sheet open. Scrolls to the end and
 * checks the last thing to tap is whole, and clear of the tab bar and the tour bar.
 */
function auditTheEndInPage(): Finding[] {
  const findings: Finding[] = [];
  const main = document.querySelector("main") ?? document.documentElement;
  // Whatever scrolls the screen: main, or with large text the column around it.
  let scroller: Element = document.documentElement;
  for (let at: Element | null = main; at; at = at.parentElement) {
    if (at.scrollHeight > at.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(at).overflowY)) {
      scroller = at;
      break;
    }
  }
  scroller.scrollTop = scroller.scrollHeight;
  const stuck = (el: Element): boolean => {
    for (let at: Element | null = el; at && at !== main; at = at.parentElement) {
      if (/sticky|fixed/.test(getComputedStyle(at).position)) return true;
    }
    return false;
  };
  // The last thing to tap is the lowest one. A hidden radio is tapped through its label.
  const controls = [...main.querySelectorAll<HTMLElement>('a[href], button, input:not([type="hidden"]), textarea, [role="switch"]')]
    .filter((el) => el.checkVisibility({ visibilityProperty: true }) && !el.closest('[inert], [aria-hidden="true"]') && !stuck(el))
    .map((el) => (el.getBoundingClientRect().width <= 1 ? (el.closest("label") ?? el) : el));
  const el = controls.sort((a, b) => a.getBoundingClientRect().bottom - b.getBoundingClientRect().bottom).pop();
  if (!el) return findings;
  // Words may follow it. Then it sits above the end, and is brought back into view the way focus would bring it.
  el.scrollIntoView({ block: "nearest" });
  const say = `${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 50)}"`;
  const rect = el.getBoundingClientRect();
  const box = scroller === document.documentElement ? { top: 0, bottom: window.innerHeight } : scroller.getBoundingClientRect();
  const frame = { top: Math.max(0, box.top), bottom: Math.min(window.innerHeight, box.bottom) };
  if (rect.top < frame.top - 1 || rect.bottom > frame.bottom + 1) {
    findings.push({
      check: "the end of the page",
      what: `${say} spans ${Math.round(rect.top)} to ${Math.round(rect.bottom)}, and the screen shows ${Math.round(frame.top)} to ${Math.round(frame.bottom)}`,
    });
  }
  const bars = [...document.querySelectorAll('nav[aria-label="Main"], section[aria-label="Guided tour"], header, footer')].filter((bar) => !main.contains(bar));
  for (const part of main.querySelectorAll("*")) if (/sticky|fixed/.test(getComputedStyle(part).position)) bars.push(part);
  for (const bar of bars) {
    const edge = bar.getBoundingClientRect();
    if (Math.min(rect.bottom, edge.bottom) - Math.max(rect.top, edge.top) > 1 && Math.min(rect.right, edge.right) - Math.max(rect.left, edge.left) > 1) {
      findings.push({ check: "the end of the page", what: `${say} is under the ${bar.getAttribute("aria-label") ?? bar.tagName.toLowerCase()} bar` });
    }
  }
  const top = document.elementFromPoint((rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2);
  if (!top || !(el.contains(top) || top.contains(el))) findings.push({ check: "the end of the page", what: `${say} is covered` });
  return findings;
}

/** What a screen reader is given, in order: one h1, no skipped heading level, and a name on every control. */
async function auditSpokenOrder(page: Page, sheetOpen: boolean): Promise<Finding[]> {
  const findings: Finding[] = [];
  const lines = (await page.locator("body").ariaSnapshot()).split("\n");
  const levels: number[] = [];
  for (const line of lines) {
    const item = /^\s*- '?([a-z]+)\b(.*)$/.exec(line);
    if (!item) continue;
    const [, role = "", rest = ""] = item;
    const named = /^ "(?:[^"\\]|\\.)+"/.test(rest);
    if (role === "heading") {
      levels.push(Number(/\[level=(\d)\]/.exec(rest)?.[1] ?? 0));
      if (!named) findings.push({ check: "names", what: "a heading with no words" });
    } else if (["button", "link", "switch", "radio", "checkbox", "textbox", "menuitemradio", "dialog"].includes(role) && !named) {
      findings.push({ check: "names", what: `a ${role} with no name: ${line.trim()}` });
    }
  }
  const h1s = levels.filter((level) => level === 1).length;
  if (h1s !== 1) findings.push({ check: "headings", what: `${h1s} h1 on the screen` });
  if (!sheetOpen && levels[0] !== 1) findings.push({ check: "headings", what: `the first heading is level ${levels[0]}` });
  levels.forEach((level, index) => {
    const before = levels[index - 1];
    if (before !== undefined && level > before + 1) findings.push({ check: "headings", what: `a level ${level} heading follows a level ${before}` });
  });
  return findings;
}

/** axe at this size: serious and critical findings, kept so the walk carries on and reports them all. */
async function blockingAxeIssues(page: Page, where: string): Promise<Finding[]> {
  try {
    await expectNoBlockingAxeIssues(page, where);
    return [];
  } catch (error) {
    return [{ check: "axe", what: String(error instanceof Error ? error.message : error).replace(/\[\d+m/g, "").split("\n").filter((line) => line.startsWith("+   ")).join(" ") }];
  }
}

async function auditScreen(page: Page, where: string, withAxe: boolean, sheetOpen: boolean): Promise<{ findings: string[]; small: string[] }> {
  const audit = await page.evaluate(auditInPage);
  const spoken = await auditSpokenOrder(page, sheetOpen);
  const end = sheetOpen || (await page.locator('[role="menu"]').count()) > 0 ? [] : await page.evaluate(auditTheEndInPage);
  const axe = withAxe ? await blockingAxeIssues(page, where) : [];
  return {
    findings: [...audit.findings, ...spoken, ...end, ...axe].map((finding) => `${where}: ${finding.check}: ${finding.what}`),
    small: audit.small,
  };
}

/** Focus stays in the top sheet through a full turn of Tab, both ways. */
async function expectFocusHeld(page: Page, where: string) {
  const inside = () =>
    page.evaluate(() => {
      const dialogs = [...document.querySelectorAll('[role="dialog"][aria-modal="true"]')];
      return dialogs[dialogs.length - 1]?.contains(document.activeElement) ?? false;
    });
  expect(await inside(), `${where}: focus moves into the sheet`).toBe(true);
  for (const key of ["Tab", "Shift+Tab"]) {
    for (let press = 0; press < 14; press += 1) {
      await page.keyboard.press(key);
      expect(await inside(), `${where}: focus after ${key} ${press + 1}`).toBe(true);
    }
  }
}

for (const setup of SETUPS) {
  for (const viewer of VIEWERS) {
    test.describe(`a phone at ${setup.name}, as ${viewer.name}`, () => {
      test.use({ viewport: setup.viewport, isMobile: true, hasTouch: true });
      const tag = `${viewer.name} at ${setup.name}`;

      test.beforeEach(async ({ page }) => {
        if (setup.textZoom) await doubleTheText(page);
      });

      test("every screen fits, reads in order and ends clear of the bars", async ({ page }) => {
        test.setTimeout(600_000);
        const findings: string[] = [];
        const small = new Set<string>();
        for (const scene of screens(viewer)) {
          await openAt(page, scene.route, scene.story ?? viewer.story);
          await scene.act?.(page);
          await settle(page);
          const found = await auditScreen(page, `${scene.name}, ${tag}`, setup.axe, false);
          findings.push(...found.findings);
          found.small.forEach((line) => small.add(line));
        }
        if (small.size > 0) console.log(`tap targets under 44 px, ${tag}: ${JSON.stringify([...small].sort(), null, 1)}`);
        expect(findings).toEqual([]);
      });

      test("every sheet fits, has a name, holds focus and gives it back", async ({ page }) => {
        test.setTimeout(600_000);
        const findings: string[] = [];
        const small = new Set<string>();
        for (const scene of sheets(viewer)) {
          const where = `${scene.name}, ${tag}`;
          await openAt(page, scene.route, scene.story ?? viewer.story);
          await scene.act?.(page);
          const opener = scene.opener(page);
          await opener.scrollIntoViewIfNeeded();
          await opener.tap();
          const sheet = page.getByRole("dialog", { name: scene.sheet }).last();
          await expect(sheet, where).toBeVisible();
          await expect(sheet, where).toHaveAttribute("aria-modal", "true");
          await settle(page);
          const found = await auditScreen(page, where, setup.axe, true);
          findings.push(...found.findings);
          found.small.forEach((line) => small.add(line));
          await expectFocusHeld(page, where);
          await page.keyboard.press("Escape");
          await expect(page.getByRole("dialog"), where).toHaveCount(0);
          await expect(scene.returnsTo?.(page) ?? opener, `${where}: focus returns to what opened it`).toBeFocused();
        }
        if (small.size > 0) console.log(`tap targets under 44 px in sheets, ${tag}: ${JSON.stringify([...small].sort(), null, 1)}`);
        expect(findings).toEqual([]);
      });
    });
  }
}

const PHONE = { width: 390, height: 844 };
const SMALL_PHONE = { width: 320, height: 640 };

for (const viewer of VIEWERS) {
  test.describe(`a phone, as ${viewer.name}`, () => {
    test.use({ viewport: PHONE, isMobile: true, hasTouch: true });

    test("a reply in the chat is read out: focus moves to it", async ({ page }) => {
      await openAt(page, "/chats", viewer.story);
      const questions = main(page).getByRole("list", { name: "Questions to pick" }).getByRole("button");
      for (const nth of [1, 2]) {
        await questions.first().tap();
        await expect(main(page).locator("[data-reply]")).toHaveCount(nth);
        // Focus lands on the new question and its reply together, so a screen reader reads both.
        const spoken = await page.evaluate(() => {
          const at = document.activeElement;
          const replies = [...document.querySelectorAll("[data-reply]")];
          return { holdsNewest: at?.contains(replies[replies.length - 1] ?? null) ?? false, heading: at?.querySelector("h2")?.textContent ?? "" };
        });
        expect(spoken.holdsNewest, `reply ${nth}`).toBe(true);
        expect(spoken.heading.trim().length, `reply ${nth} has its question as a heading`).toBeGreaterThan(0);
      }
    });

    test("the landmarks come in reading order", async ({ page }) => {
      await openAt(page, "/home", { ...viewer.story, tourStep: 3 });
      const order = await page.evaluate(() =>
        [...document.querySelectorAll('header, main, section[aria-label="Guided tour"], nav[aria-label="Main"], footer')]
          .filter((el) => !el.parentElement?.closest("main"))
          .map((el) => el.getAttribute("aria-label") ?? el.tagName.toLowerCase()),
      );
      expect(order).toEqual(["header", "main", "Guided tour", "Main", "footer"]);
      await expect(page.getByRole("region", { name: "Guided tour" }).locator("[aria-live='polite']")).toContainText("Step 3 of 6");
    });
  });

  test.describe(`a phone with reduced motion, as ${viewer.name}`, () => {
    test.use({ viewport: PHONE, isMobile: true, hasTouch: true, reducedMotion: "reduce" });

    /** Nothing is moving for long enough to see, checked at once, with no wait for anything to settle. */
    const expectStill = async (page: Page, where: string) => {
      const moving = await page.evaluate(() =>
        document
          .getAnimations()
          // The stylesheet cuts every transition to a hundredth of a millisecond. That is not motion.
          .filter((animation) => animation.playState === "running" && Number(animation.effect?.getComputedTiming().duration ?? 0) > 20)
          .map((animation) => (animation as CSSAnimation).animationName ?? "a transition"),
      );
      expect(moving, `${where}: still moving`).toEqual([]);
    };

    test("no screen, sheet, menu or tour ring moves", async ({ page }) => {
      test.setTimeout(120_000);
      for (const route of ["/intro", "/home", "/chats", "/records", "/people"]) {
        await page.goto(`./#${route}`);
        await expectStill(page, route);
      }
      await openAt(page, "/home", { ...viewer.story, tourStep: 3 }, true);
      // The menu's dot stays and its ping is gone. The tour's ring is a still outline.
      const menuButton = page.getByRole("button", { name: "Menu", exact: true });
      await expect(menuButton.locator(".animate-ping")).toBeHidden();
      const ring = page.locator("[data-tour-target]").first();
      await expect(ring).toBeVisible();
      expect(await ring.evaluate((node) => getComputedStyle(node).animationName)).toBe("none");
      expect(await ring.evaluate((node) => getComputedStyle(node).outlineStyle)).toBe("solid");
      await expectStill(page, "the tour on /home");

      for (const scene of sheets(viewer)) {
        await openAt(page, scene.route, scene.story ?? viewer.story);
        await scene.act?.(page);
        const opener = scene.opener(page);
        await opener.scrollIntoViewIfNeeded();
        await opener.tap();
        const sheet = page.getByRole("dialog", { name: scene.sheet }).last();
        await expect(sheet, scene.name).toBeVisible();
        await expectStill(page, scene.name);
        const rest = await sheet.evaluate((node) => {
          const style = getComputedStyle(node);
          return { opacity: style.opacity, moved: style.transform !== "none" && style.transform !== "matrix(1, 0, 0, 1, 0, 0)" };
        });
        expect(rest, scene.name).toEqual({ opacity: "1", moved: false });
      }
    });
  });
}

for (const setup of [SETUPS[0]!, SETUPS[1]!, SETUPS[4]!]) {
  test.describe(`the menu's nudge at ${setup.name}`, () => {
    test.use({ viewport: setup.viewport, isMobile: true, hasTouch: true });

    test("the note fits, has a name, opens the menu and then stays away", async ({ page }) => {
      if (setup.textZoom) await doubleTheText(page);
      await openAt(page, "/home", VIEWERS[0].story, true);
      const note = page.locator("[data-menu-nudge]");
      await expect(note).toBeVisible();
      await expect(note).toHaveAccessibleName("Why this screen? It's in the menu.");
      const box = await note.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x, "the note starts on the screen").toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width, "the note ends on the screen").toBeLessThanOrEqual(setup.viewport.width);
      expect(await note.evaluate((node) => node.scrollWidth <= node.clientWidth + 1), "the note holds its words").toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
      await note.tap();
      const menu = page.getByRole("dialog", { name: "Menu" });
      await expect(menu.getByText("Why this screen")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(menu).toHaveCount(0);
      await expect(note).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Menu", exact: true })).toBeFocused();
    });
  });
}

// Six pictures of the phone for screenshots/final: the small phone, and text at 200%.
const SHOTS = "screenshots/final";
mkdirSync(SHOTS, { recursive: true });
const clara = VIEWERS[0].story;
const stevie = VIEWERS[1].story;
const PICTURES: { name: string; viewport: { width: number; height: number }; textZoom: boolean; scene: Scene; tap?: (page: Page) => Locator }[] = [
  { name: "33-phone-320-summary", viewport: SMALL_PHONE, textZoom: false, scene: { name: "", route: "/home", story: clara } },
  { name: "34-phone-320-tour", viewport: SMALL_PHONE, textZoom: false, scene: { name: "", route: "/home", story: { ...clara, tourStep: 3 } } },
  { name: "35-phone-320-questions", viewport: SMALL_PHONE, textZoom: false, scene: { name: "", route: "/home/disagree", story: clara } },
  {
    name: "36-phone-320-what-clara-sees",
    viewport: SMALL_PHONE,
    textZoom: false,
    scene: { name: "", route: "/people/sharing", story: stevie },
    tap: (page) => main(page).getByRole("button", { name: /^Clara/ }),
  },
  { name: "37-phone-390-text-200-summary", viewport: PHONE, textZoom: true, scene: { name: "", route: "/home", story: clara } },
  {
    name: "38-phone-390-text-200-menu",
    viewport: PHONE,
    textZoom: true,
    scene: { name: "", route: "/home", story: clara },
    tap: (page) => page.getByRole("button", { name: "Menu", exact: true }),
  },
];

for (const picture of PICTURES) {
  test.describe(`picture ${picture.name}`, () => {
    test.use({ viewport: picture.viewport, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });

    test("is taken", async ({ page }) => {
      if (picture.textZoom) await doubleTheText(page);
      await openAt(page, picture.scene.route, picture.scene.story ?? clara);
      if (picture.tap) {
        await picture.tap(page).tap();
        await expect(page.getByRole("dialog")).toBeVisible();
      }
      await settle(page);
      await page.screenshot({ path: `${SHOTS}/${picture.name}.png` });
    });
  });
}
