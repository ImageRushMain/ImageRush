/** @type {import('tailwindcss').Config} */
module.exports = {
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#f5f3ff",
          100: "#ede9fe",
          200: "#ddd6fe",
          300: "#c4b5fd",
          400: "#a78bfa",
          500: "#8b5cf6",
          600: "#7c3aed",
          700: "#6d28d9",
          800: "#5b21b6",
          900: "#4c1d95",
          950: "#2e1065",
        },
        dark: {
          50: "#fafafa",
          100: "#f4f4f5",
          200: "#e4e4e7",
          300: "#d4d4d8",
          400: "#a1a1aa",
          500: "#71717a",
          600: "#52525b",
          700: "#3f3f46",
          800: "#27272a",
          900: "#18181b",
          950: "#09090b",
        },
        neon: {
          cyan: "#00f0ff",
          pink: "#ff007f",
          purple: "#9d00ff",
          yellow: "#e2ff00",
        },
        bone: "#F5F2EB", // warm gallery clay tone
        crisp: "#FBFBFA", // clean sharp off-white/border color
        "surface-card": "#FFFFFF", // white background card surface
        "neutral-primary": "var(--color-neutral-primary)",
        "neutral-secondary": "var(--color-neutral-secondary)",
      },
      fontFamily: {
        sans: ["Geist", "Plus Jakarta Sans", "sans-serif"],
        display: ["Cabinet Grotesk", "Outfit", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
      spacing: {
        "18": "4.5rem",
        "22": "5.5rem",
        "26": "6.5rem",
        "30": "7.5rem",
      },
      boxShadow: {
        neon: "0 0 15px rgba(139, 92, 246, 0.5)",
        "neon-cyan": "0 0 15px rgba(0, 240, 255, 0.6)",
        "neon-pink": "0 0 15px rgba(255, 0, 127, 0.6)",
        "diffuse-lg": "0 20px 40px -15px rgba(0,0,0,0.05)",
        "diffuse-xl": "0 30px 60px -20px rgba(0,0,0,0.08)",
      },
      animation: {
        "glitch-scan": "glitch 1s linear infinite",
        "pulse-glow": "pulseGlow 2s ease-in-out infinite",
      },
      keyframes: {
        glitch: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(5px)" },
        },
        pulseGlow: {
          "0%, 100%": { opacity: 0.8, filter: "brightness(1)" },
          "50%": { opacity: 1, filter: "brightness(1.3)" },
        }
      }
    },
  },
  plugins: [],
};
