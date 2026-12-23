/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        // Jerlia Blue palette. Values live in src/index.css so the whole
        // storefront and admin can be re-themed from one place.
        blue: "rgb(var(--color-blue) / <alpha-value>)",
        midnight: "rgb(var(--color-midnight) / <alpha-value>)",
        serenity: "rgb(var(--color-serenity) / <alpha-value>)",
        mist: "rgb(var(--color-mist) / <alpha-value>)",
        champagne: "rgb(var(--color-champagne) / <alpha-value>)",
        paper: "rgb(var(--color-paper) / <alpha-value>)",
        white: "rgb(var(--color-white) / <alpha-value>)",
        line: "rgb(var(--color-line) / <alpha-value>)",
        stone: "rgb(var(--color-stone) / <alpha-value>)",
      },
      fontFamily: {
        sans: ["var(--font-sans)"],
        serif: ["var(--font-display)"],
        display: ["var(--font-display)"],
        accent: ["var(--font-accent)"],
      },
      transitionTimingFunction: {
        soft: "var(--ease-out-soft)",
      },
      transitionDuration: {
        fast: "var(--dur-fast)",
        base: "var(--dur-base)",
        320: "var(--dur-base)",
        slow: "var(--dur-slow)",
      },
      letterSpacing: {
        wideish: "0.06em",
      },
      maxWidth: {
        content: "1400px",
      },
    },
  },
  plugins: [],
};
