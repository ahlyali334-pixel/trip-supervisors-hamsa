import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' عشان الموقع يشتغل من أي رابط على GitHub Pages (https://USER.github.io/REPO/)
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { port: 5173 },
});
