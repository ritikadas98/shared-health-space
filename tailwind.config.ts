import type { Config } from "tailwindcss";
import plugin from "tailwindcss/plugin";

// Design tokens. They follow the spec's "Design direction": a warm off-white
// page, white cards with thin warm-grey borders, near-black text, one muted
// teal used only for source chips, a colour per person, and soft tints for the
// summary's section icons. No red, amber or green on anything medical. System fonts for all the words, so nothing is
// downloaded. The one font file is Caveat, kept in src/assets/fonts, for the drawing of the handwritten prescription. Every text colour below meets WCAG AA on the surfaces it is
// used on (checked with axe in e2e/shell.spec.ts).
const config: Config = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      screens: {
        // From this width up, the app sits in a phone frame beside the explain panel.
        lap: "900px",
      },
      colors: {
        ink: {
          DEFAULT: "#0d0d0d", // text and primary buttons
          muted: "#5d5d5d", // secondary text, 6.6:1 on white
        },
        // The warm, paper-like page behind the phone and under the cards.
        canvas: "var(--canvas)", // #faf8f5, washed in the viewer's colour inside the phone (see PhoneFrame)
        surface: {
          DEFAULT: "#ffffff", // cards and bars, so they lift off the canvas
          soft: "#f4f1ec", // side panel, quiet cards
          sunk: "#ebe7e0", // pressed and selected states
        },
        line: {
          DEFAULT: "#e6e1d9", // thin warm-grey borders
          strong: "#8a857d", // control outlines that need 3:1
        },
        // A colour per person. Pastel fill, darker text of the same hue
        // (each pair is 6.8:1 or better). Use through src/lib/personColor.ts.
        person: {
          stevie: { tint: "#fbe2d2", line: "#efc3a6", ink: "#7a3b16", wash: "#fdf2ea" }, // soft peach
          clara: { tint: "#dfeadd", line: "#b7ceb5", ink: "#2f5136", wash: "#eff5ee" }, // sage
          sam: { tint: "#e8e2f6", line: "#c9bdea", ink: "#4c3b85", wash: "#f4f1fb" }, // lavender
        },
        // Soft tints for the summary's section icon tiles. Never red, amber or green.
        section: {
          blue: { tint: "#e1eaf5", ink: "#2c4f7c" },
          violet: { tint: "#ebe4f4", ink: "#56407f" },
          sand: { tint: "#f1e8d6", ink: "#6b5330" },
          slate: { tint: "#e6e9ee", ink: "#445061" },
        },
        accent: {
          DEFAULT: "#0f6f68", // the one accent: source chips, small highlights
          strong: "#0a544f", // accent text on the tint
          tint: "#e2f0ee", // highlight behind a cited passage
          line: "#a9d2cd",
        },
        paper: {
          DEFAULT: "#fbf9f4", // a slightly off-white page
          line: "#e6e1d5",
          ink: "#2b2a27",
          smudge: "#8d8a82",
        },
      },
      fontFamily: {
        sans: [
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
        // For the drawing of the handwritten prescription only. Caveat is a local file (see index.css).
        hand: ["Caveat", "Bradley Hand", "Segoe Print", "cursive"],
      },
      fontSize: {
        "2xs": ["0.6875rem", { lineHeight: "0.875rem" }],
        xs: ["0.75rem", { lineHeight: "1rem" }],
        sm: ["0.875rem", { lineHeight: "1.25rem" }],
        base: ["1rem", { lineHeight: "1.5rem" }],
        lg: ["1.125rem", { lineHeight: "1.625rem" }],
        xl: ["1.25rem", { lineHeight: "1.625rem", letterSpacing: "-0.01em" }], // 20px: page titles
        "2xl": ["1.375rem", { lineHeight: "1.75rem", letterSpacing: "-0.015em" }], // 22px: the few lead titles. One line at 390 px where it can be
      },
      borderRadius: {
        card: "16px",
        page: "8px", // paper documents: squarer than cards, like real pages
        frame: "44px",
        screen: "36px",
      },
      spacing: {
        "phone-w": "390px",
        "phone-h": "844px",
        tap: "2.75rem", // 44px, the smallest comfortable touch target
      },
      keyframes: {
        "sheet-fade": { from: { opacity: "0" }, to: { opacity: "1" } },
        // No fade: text keeps its full contrast from the first frame.
        unfold: { from: { transform: "translateY(-4px)" }, to: { transform: "none" } },
        "sheet-rise": { from: { opacity: "0", transform: "translateY(16px)" }, to: { opacity: "1", transform: "none" } },
      },
      animation: {
        "sheet-fade": "sheet-fade 0.2s ease-out",
        "sheet-rise": "sheet-rise 0.2s ease-out",
        // A folded section opening: it answers the tap, and is gone in a blink.
        unfold: "unfold 0.18s ease-out",
      },
      boxShadow: {
        frame: "0 24px 48px -16px rgb(13 13 13 / 0.18), 0 2px 6px rgb(13 13 13 / 0.06)",
        pop: "0 8px 24px -8px rgb(13 13 13 / 0.16), 0 1px 2px rgb(13 13 13 / 0.06)",
        // A sheet of paper lying on the card: a tight contact shadow and a short soft one.
        page: "0 1px 1px rgb(13 13 13 / 0.05), 0 5px 12px -8px rgb(13 13 13 / 0.16)",
        // The few cards a screen leads with. Barely there, so borders still carry the structure.
        card: "0 1px 2px rgb(13 13 13 / 0.04), 0 10px 24px -18px rgb(13 13 13 / 0.2)",
      },
    },
  },
  plugins: [
    // tight: the phone is under 18rem wide, which only happens with large text
    // (a 320 px phone at the usual text size is 20rem). The frame is the container,
    // so this follows the text size, which a media query cannot see.
    plugin(({ addVariant }) => addVariant("tight", "@container phone (max-width: 18rem)")),
  ],
};

export default config;
