/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        ivory: {
          50: "#FCFAF6",
          100: "#F8F4EE",
          200: "#F1EBE2",
        },
        ink: {
          900: "#1C1C19",
          700: "#3D3D38",
          500: "#6B6B64",
        },
        emerald: {
          800: "#1F4D3A",
          700: "#24614A",
          50: "#F2F7F5",
        },
        line: "#E6E0D8",
      },
      fontFamily: {
        serif: ["\"Cormorant Garamond\"", "Georgia", "Times New Roman", "serif"],
        sans: ["\"Source Sans 3\"", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
      },
      letterSpacing: {
        wideish: "0.14em",
      },
      maxWidth: {
        content: "1280px",
      },
    },
  },
  plugins: [],
};
