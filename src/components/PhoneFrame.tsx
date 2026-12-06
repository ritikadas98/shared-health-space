import type { ReactNode } from "react";

/**
 * On a laptop, a phone-sized frame around the app. Under 900 px it adds
 * nothing, and the app fills the screen.
 */
export function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <div className="h-dvh lap:box-content lap:h-phone-h lap:max-h-[calc(100dvh-4rem)] lap:w-phone-w lap:rounded-frame lap:border-8 lap:border-ink lap:shadow-frame">
      <div className="relative h-full overflow-hidden bg-canvas lap:rounded-screen">{children}</div>
    </div>
  );
}
