const baseConfig = require("@imagerush/tailwind-config");

/** @type {import('tailwindcss').Config} */
module.exports = {
  ...baseConfig,
  theme: {
    ...baseConfig.theme,
    extend: {
      ...baseConfig.theme?.extend,
      colors: {
        ...baseConfig.theme?.extend?.colors,
        canvas: "#09090b",
        card: {
          DEFAULT: "#111113",
          premium: "#111113",
        },
        border: {
          DEFAULT: "#1d1d20",
          premium: "#1d1d20",
        },
        accent: {
          DEFAULT: "#3B82F6",
          blue: "#3B82F6",
          electric: "#3B82F6",
        },
      },
    },
  },
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
    "../../packages/ui/src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
};
