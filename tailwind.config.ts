import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        teal: {
          DEFAULT: '#1A64E8',
          light: '#E7EFFD',
          dark: '#1A5FE0',
        },
        brand: {
          dark: '#0A1730',
          mid: '#44506A',
          light: '#F3F5F9',
          border: '#DCE1EA',
        },
      },
      fontFamily: {
        sans: ['DM Sans', 'sans-serif'],
      },
    },
  },
  plugins: [],
}

export default config
