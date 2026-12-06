import { LazyMotion, domAnimation, m, useReducedMotion } from "framer-motion";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Outlet, useLocation, useNavigationType } from "react-router-dom";
import { explainFor } from "../content/explain";
import { ConceptLabel } from "./ConceptLabel";
import { ExplainPanel } from "./ExplainPanel";
import { MenuSheet } from "./MenuSheet";
import { PhoneFrame } from "./PhoneFrame";
import { TabBar } from "./TabBar";
import { TopBar } from "./TopBar";
import { TourBar } from "./TourBar";

/** Routes that sit inside the tabs. Intro and start come before them, with no bars. */
const TAB_ROUTES = ["home", "chats", "records", "accounts", "people"];

const APP_NAME = "Shared health space";

/**
 * The frame every screen sits in. Laptop: the phone frame and the explain
 * panel side by side, centred together, with the panel on the right. Under 900 px: the app alone, filling the screen.
 */
export function AppShell() {
  const { pathname } = useLocation();
  const reduceMotion = useReducedMotion();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  // With large text the whole column scrolls, not the screen between the bars.
  const columnRef = useRef<HTMLDivElement>(null);
  const inTabs = TAB_ROUTES.includes(pathname.split("/")[1] ?? "");
  const navigationType = useNavigationType();
  // Where each screen was scrolled to, so going back lands in the same place.
  const scrolls = useRef(new Map<string, number>());
  const shownPath = useRef(pathname);

  // A layout effect, so it runs before the browser reports any scroll for the new screen.
  useLayoutEffect(() => {
    // A new screen starts at the top. Going back returns to where you were.
    shownPath.current = pathname;
    const top = navigationType === "POP" ? (scrolls.current.get(pathname) ?? 0) : 0;
    // Only one of the two scrolls at a time. The other stays at 0.
    for (const scroller of [mainRef.current, columnRef.current]) {
      if (scroller) scroller.scrollTop = Math.min(top, scroller.scrollHeight - scroller.clientHeight);
    }
  }, [pathname, navigationType]);

  useEffect(() => {
    // The screen's name goes in the browser tab.
    // The intro is the front door, so it carries the plain name.
    document.title = pathname.startsWith("/intro") ? APP_NAME : `${explainFor(pathname).title} · ${APP_NAME}`;
  }, [pathname]);

  const closeMenu = () => {
    setMenuOpen(false);
    menuButtonRef.current?.focus();
  };

  return (
    <LazyMotion features={domAnimation} strict>
      <div className="lap:flex lap:h-dvh lap:items-center lap:justify-center lap:gap-10 lap:overflow-hidden lap:px-6">
        <div className="lap:shrink-0">
          <PhoneFrame>
            <div
              ref={columnRef}
              onScroll={(event) => {
                if (event.target === event.currentTarget) scrolls.current.set(shownPath.current, event.currentTarget.scrollTop);
              }}
              className="flex h-full flex-col tight:overflow-y-auto"
            >
              <a
                href="#main"
                onClick={(event) => {
                  // The hash belongs to the router, so move focus by hand.
                  event.preventDefault();
                  mainRef.current?.focus();
                }}
                className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-40 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:text-white"
              >
                Skip to content
              </a>
              {inTabs && <TopBar onOpenMenu={() => setMenuOpen(true)} menuButtonRef={menuButtonRef} />}
              <main
                ref={mainRef}
                id="main"
                tabIndex={-1}
                onScroll={(event) => scrolls.current.set(shownPath.current, event.currentTarget.scrollTop)}
                className="relative flex-1 overflow-y-auto outline-none tight:shrink-0 tight:overflow-visible"
              >
                <m.div
                  key={pathname}
                  className="flex min-h-full flex-col"
                  initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.18, ease: "easeOut" }}
                >
                  <Outlet />
                </m.div>
              </main>
              {/* The intro is the front door: the tour has not started there, so no bar. */}
              {!pathname.startsWith("/intro") && <TourBar />}
              {inTabs && <TabBar />}
              <footer className={`px-4 pb-2 ${inTabs ? "bg-surface pt-0.5" : "pt-2"}`}>
                <ConceptLabel />
              </footer>
              <MenuSheet open={menuOpen} onClose={closeMenu} />
              {/* Sheets opened from inside a screen, such as the list of papers behind a line, are drawn here. */}
              <div id="sheet-root" />
            </div>
          </PhoneFrame>
        </div>
        <ExplainPanel />
      </div>
    </LazyMotion>
  );
}
