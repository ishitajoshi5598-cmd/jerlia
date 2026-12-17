/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        // Customer storefront palette. Values live in src/index.css so the
        // whole look can be re-themed from one place.
        paper: "rgb(var(--color-paper) / <alpha-value>)",
        ink: {
          900: "rgb(var(--color-ink) / <alpha-value>)",
          700: "rgb(var(--color-ink-soft) / <alpha-value>)",
          600: "rgb(var(--color-ink-muted) / <alpha-value>)",
          500: "rgb(var(--color-grey) / <alpha-value>)",
        },
        mist: "rgb(var(--color-mist) / <alpha-value>)",
        line: "rgb(var(--color-line) / <alpha-value>)",

        // Legacy token names kept so the admin screens inherit the same
        // neutral palette without being redesigned.
        ivory: {
          50: "rgb(var(--color-paper) / <alpha-value>)",
          100: "rgb(var(--color-mist) / <alpha-value>)",
          200: "rgb(var(--color-line) / <alpha-value>)",
        },
        emerald: {
          900: "rgb(var(--color-ink) / <alpha-value>)",
          800: "rgb(var(--color-ink) / <alpha-value>)",
          700: "rgb(var(--color-ink-soft) / <alpha-value>)",
          200: "rgb(var(--color-line) / <alpha-value>)",
          50: "rgb(var(--color-mist) / <alpha-value>)",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)"],
        serif: ["var(--font-sans)"],
      },
      letterSpacing: {
        wideish: "0.16em",
      },
      maxWidth: {
        content: "1360px",
      },
    },
  },
  plugins: [],
};
