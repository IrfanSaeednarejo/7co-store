import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#090A0C",
        surface: "#12151A",
        raised: "#1B2027",
        interactive: "#262C34",
        primary: "#F4F3EF",
        secondary: "#B7BBC2",
        muted: "#A4A9B1",
        accent: {
          DEFAULT: "#D7A84B",
          hover: "#F0C66D",
        },
        success: "#48B887",
        warning: "#F0B84B",
        error: "#F06A64",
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
