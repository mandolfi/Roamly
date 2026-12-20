import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: { extend: { colors: { ink: "#142B3B", ocean: "#176B87", sky: "#DCEFF3", coral: "#F28B62", sand: "#F7F4EE", leaf: "#477B62" }, boxShadow: { soft: "0 12px 40px rgba(20, 43, 59, 0.08)" } } },
  plugins: [],
};
export default config;
