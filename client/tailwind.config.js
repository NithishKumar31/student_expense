/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#f5f5f6',
          100: '#e5e6e8',
          200: '#cfd1d5',
          300: '#aeb1b8',
          400: '#858992',
          500: '#6a6e77',
          600: '#5a5d65',
          700: '#4c4f56',
          800: '#2d2f34',
          900: '#1f2125',
          950: '#141518',
        },
        carbon: {
          DEFAULT: '#1f2125',
          light: '#2a2d32',
          dark: '#141518',
        },
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
