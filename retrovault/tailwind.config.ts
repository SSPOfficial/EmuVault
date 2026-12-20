import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        vault: { bg: "#0b0b12", card: "#151522", line: "#26263a", accent: "#ff4d6d", accent2: "#7c5cff", text: "#ececf4", muted: "#a0a0b8" },
      },
      fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
};
export default config;
