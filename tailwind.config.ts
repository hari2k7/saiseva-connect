import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        saffron: "#f4901e",
        maroon: "#7a1f2b",
      },
    },
  },
  plugins: [],
};

export default config;
