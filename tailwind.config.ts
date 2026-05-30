import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        teal: {
          DEFAULT: '#2196C4',
          light: '#e8f4fa',
          dark: '#1a7aaa',
        },
        brand: {
          dark: '#1a1a2e',
          mid: '#4a4a5a',
          light: '#f8f9fc',
          border: '#dde3ed',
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
