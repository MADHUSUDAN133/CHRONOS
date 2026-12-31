import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        "chronos-bg": "var(--chronos-bg)",
        "chronos-secondary": "var(--chronos-bg-secondary)",
        "chronos-sidebar": "var(--chronos-sidebar)",
        "chronos-card": "var(--chronos-card)",
        "chronos-elevated": "var(--chronos-elevated)",
        "chronos-violet": "var(--chronos-violet)",
        "chronos-cyan": "var(--chronos-cyan)",
        "chronos-text": "var(--chronos-text)",
        "chronos-text-secondary": "var(--chronos-text-secondary)",
        "chronos-muted": "var(--chronos-muted)",
        "chronos-border": "var(--chronos-border)",
        "chronos-success": "var(--chronos-success)",
        "chronos-warning": "var(--chronos-warning)",
        "chronos-error": "var(--chronos-error)",
      },
      fontFamily: {
        display: ["var(--font-display)", "Inter Tight", "system-ui", "sans-serif"],
        sans: ["var(--font-body)", "Plus Jakarta Sans", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains)", "JetBrains Mono", "monospace"],
      },
      backgroundImage: {
        "chronos-gradient": "linear-gradient(135deg, #8B5CF6, #38BDF8)",
      },
    },
  },
  plugins: [],
};

export default config;
