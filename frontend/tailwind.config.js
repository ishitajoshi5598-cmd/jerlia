/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        // Atelier Brass palette. Values live in src/index.css so the whole
        // look can be re-themed from one place.
        brass: "rgb(var(--color-brass) / <alpha-value>)",
        olive: {
          DEFAULT: "rgb(var(--color-olive) / <alpha-value>)",
          deep: "rgb(var(--color-olive-deep) / <alpha-value>)",
        },
        lime: "rgb(var(--color-lime) / <alpha-value>)",
        linen: "rgb(var(--color-linen) / <alpha-value>)",
        parchment: "rgb(var(--color-parchment) / <alpha-value>)",
        champagne: "rgb(var(--color-champagne) / <alpha-value>)",
        hairline: "rgb(var(--color-hairline) / <alpha-value>)",
        stone: "rgb(var(--color-stone) / <alpha-value>)",

        // Legacy token names mapped onto the Atelier palette so the admin and
        // shared customer screens inherit the same colours without redesign.
        paper: "rgb(var(--color-paper) / <alpha-value>)",
        sapphire: {
          DEFAULT: "rgb(var(--color-sapphire) / <alpha-value>)",
          deep: "rgb(var(--color-sapphire-deep) / <alpha-value>)",
        },
        pearl: "rgb(var(--color-pearl) / <alpha-value>)",
        ivory: {
          50: "rgb(var(--color-pearl) / <alpha-value>)",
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
        gold: {
          DEFAULT: "rgb(var(--color-gold) / <alpha-value>)",
          soft: "rgb(var(--color-gold-soft) / <alpha-value>)",
          ink: "rgb(var(--color-gold-ink) / <alpha-value>)",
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
        reveal: "var(--dur-reveal)",
      },
      letterSpacing: {
        wideish: "0.16em",
      },
      maxWidth: {
        content: "1400px",
      },
      keyframes: {
        fadeIn: {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
      },
      animation: {
        "fade-in": "fadeIn 320ms ease-out both",
      },
    },
  },
  plugins: [],
};
