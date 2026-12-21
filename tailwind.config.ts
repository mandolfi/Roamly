import type { Config } from "tailwindcss";

/** Roamly design tokens — Mediterranean light: deep sea blue, sky, warm
 * orange, leaf green and warm sand. Class names kept stable for all pages
 * (ink/ocean/sky/coral/sand/leaf); new tokens are additive. */
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0C2B3E",
        deep: "#06324F",
        abyss: "#04263F",
        ocean: "#0E7FA8",
        lagoon: "#14A3C7",
        sky: "#DDF1F8",
        mist: "#EFF7FA",
        coral: "#FF7A45",
        ember: "#F45D22",
        sun: "#FFB84D",
        sand: "#FBF5EA",
        cream: "#FFFDF8",
        leaf: "#2E9E6B",
        moss: "#E4F3E9",
      },
      fontFamily: {
        sans: [
          '"Avenir Next"', "Avenir", "Inter", "ui-sans-serif", "system-ui",
          "-apple-system", '"Segoe UI"', "Roboto", '"Helvetica Neue"', "Arial", "sans-serif",
        ],
        display: [
          '"Avenir Next"', "Avenir", "Inter", "ui-sans-serif", "system-ui",
          "-apple-system", '"Segoe UI"', "sans-serif",
        ],
        hand: ['"Segoe Print"', '"Bradley Hand"', '"Comic Sans MS"', "cursive"],
      },
      boxShadow: {
        soft: "0 12px 40px rgba(6, 50, 79, 0.09)",
        card: "0 2px 10px rgba(6, 50, 79, 0.05), 0 18px 44px -18px rgba(6, 50, 79, 0.18)",
        lift: "0 24px 60px -18px rgba(4, 38, 63, 0.35)",
        glow: "0 12px 32px -8px rgba(244, 93, 34, 0.55)",
        header: "0 10px 36px -14px rgba(4, 38, 63, 0.28)",
      },
      borderRadius: {
        "4xl": "2rem",
        "5xl": "2.75rem",
      },
      letterSpacing: {
        tightest: "-0.035em",
      },
      keyframes: {
        "fade-up": {
          from: { opacity: "0", transform: "translateY(14px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.7s cubic-bezier(0.22, 1, 0.36, 1) both",
      },
    },
  },
  plugins: [],
};
export default config;
