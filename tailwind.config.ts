import type { Config } from "tailwindcss";

/** Roamly design tokens — Vibrant Mediterranean: saturated azure sky,
 * turquoise lagoon, hot orange, fresh leaf green, sun yellow and pink. Class names kept stable for all pages
 * (ink/ocean/sky/coral/sand/leaf); new tokens are additive. */
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#07304D",
        deep: "#006BA6",
        abyss: "#043A5E",
        ocean: "#0077B6",
        lagoon: "#00A9CE",
        sky: "#C9F0FF",
        mist: "#EAF9FF",
        coral: "#FF6B2C",
        ember: "#D9480F",
        sun: "#FFB703",
        sand: "#FFF6E5",
        cream: "#FFFDF5",
        leaf: "#0B7A43",
        moss: "#D8F5E2",
        pink: "#FF5C8A",
        berry: "#D6336C",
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
        soft: "0 12px 40px rgba(0, 90, 150, 0.12)",
        card: "0 2px 10px rgba(0, 90, 150, 0.07), 0 20px 46px -18px rgba(0, 90, 150, 0.28)",
        lift: "0 26px 62px -18px rgba(4, 58, 94, 0.42)",
        glow: "0 14px 34px -8px rgba(255, 107, 44, 0.65)",
        header: "0 10px 36px -14px rgba(0, 90, 150, 0.32)",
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
