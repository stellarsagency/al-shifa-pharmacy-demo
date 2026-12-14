/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "Segoe UI", "system-ui", "sans-serif"],
        display: ["Fraunces", "Georgia", "serif"],
        mono: ["IBM Plex Mono", "Consolas", "monospace"],
      },
      colors: {
        ink: {
          50: "#faf7f0",
          100: "#f3ede2",
          200: "#e7ddcc",
          300: "#d3c5ae",
          400: "#b3a188",
          500: "#8d7b64",
          600: "#6e5f4d",
          700: "#564a3c",
          800: "#3d352b",
          900: "#2a251f",
          950: "#171410",
        },
        brand: {
          50: "#eff7f3",
          100: "#dbeee4",
          200: "#b9ddcb",
          300: "#8cc3ab",
          400: "#5da286",
          500: "#3d8569",
          600: "#2d6a54",
          700: "#275545",
          800: "#224539",
          900: "#1d3930",
          950: "#0b241e",
        },
        copper: {
          50: "#fcf4ed",
          100: "#f7e6d7",
          200: "#edc9ad",
          300: "#dfa67d",
          400: "#cf7f50",
          500: "#bb6236",
          600: "#a34d2b",
          700: "#843c25",
          800: "#6b3222",
          900: "#582b20",
        },
      },
      borderRadius: {
        xl: "0.6rem",
        "2xl": "0.9rem",
        "3xl": "1.2rem",
      },
      boxShadow: {
        card: "0 1px 2px rgba(23,20,16,.04), 0 18px 40px -26px rgba(23,20,16,.18)",
        lift: "0 22px 50px -24px rgba(23,20,16,.28)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "slide-in": {
          "0%": { opacity: "0", transform: "translateX(12px)" },
          "100%": { opacity: "1", transform: "translateX(0)" },
        },
      },
      animation: {
        "fade-up": "fade-up .4s cubic-bezier(.16,1,.3,1) both",
        "slide-in": "slide-in .25s ease-out both",
      },
    },
  },
  plugins: [],
};
