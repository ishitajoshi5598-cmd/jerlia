/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        // Storefront palette. Values live in src/index.css so the whole look
        // can be re-themed from one place.
        paper: "rgb(var(--color-paper) / <alpha-value>)",
        ivory: {
          50: "rgb(var(--color-ivory) / <alpha-value>)",
          100: "rgb(var(--color-ivory-deep) / <alpha-value>)",
          200: "rgb(var(--color-line) / <alpha-value>)",
        },
        ink: {
          900: "rgb(var(--color-ink) / <alpha-value>)",
          700: "rgb(var(--color-ink-soft) / <alpha-value>)",
          600: "rgb(var(--color-ink-muted) / <alpha-value>)",
          500: "rgb(var(--color-grey) / <alpha-value>)",
        },
        mist: "rgb(var(--color-mist) / <alpha-value>)",
        line: "rgb(var(--color-line) / <alpha-value>)",
        gold: "rgb(var(--color-gold) / <alpha-value>)",

        // Legacy token names kept so the admin screens inherit the shared
        // palette without being redesigned.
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
        serif: ["var(--font-serif)"],
      },
      transitionTimingFunction: {
        soft: "var(--ease-out-soft)",
      },
      transitionDuration: {
        fast: "var(--dur-fast)",
        base: "var(--dur-base)",
        slow: "var(--dur-slow)",
        reveal: "var(--dur-reveal)",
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
