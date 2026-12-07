/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: { 950: "#050914", 900: "#0a1122", 850: "#0d1730", 800: "#12203f", 700: "#1b2f57" },
        electric: { 400: "#38bdf8", 500: "#0ea5e9", 600: "#0284c7" },
        accent: { 500: "#f97316", 400: "#fb923c" },
      },
      fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
};
