import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        canvas: "var(--ui-canvas)",
        surface: "var(--ui-surface)",
        raised: "var(--ui-raised)",
        interactive: "var(--ui-interactive)",
        primary: "var(--ui-primary)",
        secondary: "var(--ui-secondary)",
        muted: "var(--ui-muted)",
        accent: {
          DEFAULT: "var(--ui-accent)",
          hover: "var(--ui-accent-hover)",
        },
        success: "var(--ui-success)",
        warning: "var(--ui-warning)",
        error: "var(--ui-error)",
      },
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "sans-serif"],
      },
      fontSize: {
        xs: ["0.75rem", { lineHeight: "1rem" }],
        sm: ["0.875rem", { lineHeight: "1.25rem" }],
        base: ["1rem", { lineHeight: "1.5rem" }],
        lg: ["1.25rem", { lineHeight: "1.75rem" }],
        xl: ["1.5rem", { lineHeight: "2rem" }],
        "2xl": ["2rem", { lineHeight: "2.5rem" }],
        "3xl": ["3rem", { lineHeight: "1.1" }],
        "4xl": ["4rem", { lineHeight: "1.05" }],
      },
      borderRadius: {
        control: "4px",
        card: "8px",
        panel: "12px",
      },
      boxShadow: {
        overlay: "0 18px 48px rgb(0 0 0 / 0.36)",
      },
      transitionDuration: {
        fast: "120ms",
        standard: "220ms",
        expressive: "420ms",
      },
      transitionTimingFunction: {
        entrance: "cubic-bezier(0.16, 1, 0.3, 1)",
        state: "cubic-bezier(0.4, 0, 0.2, 1)",
      },
    },
  },
  plugins: [],
};

export default config;
