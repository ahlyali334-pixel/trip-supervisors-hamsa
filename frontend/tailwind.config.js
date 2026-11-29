export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Cairo', 'Tahoma', 'sans-serif'] },
      colors: {
        brand: { 50: '#eef3fb', 100: '#dbe6f6', 500: '#2f5ea8', 600: '#264f93', 700: '#1f3f78', 800: '#1b3a6b', 900: '#14284a', 950: '#0f1d36' },
        gold: { 400: '#f7c948', 500: '#f5b81c', 600: '#d99a0b' },
      },
    },
  },
  plugins: [],
};
