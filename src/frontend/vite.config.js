import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// /api isteklerini backend'e yönlendirir (CORS gerekmez)
export default defineConfig({
  plugins: [vue()],
  server: {
    port: 5173,
    proxy: { '/api': process.env.VITE_API_TARGET || 'http://localhost:3000' },
  },
});

