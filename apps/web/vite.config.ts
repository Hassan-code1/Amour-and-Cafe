import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const proxyTarget = process.env.VITE_API_PROXY_TARGET ?? 'http://localhost:4000';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: proxyTarget,
        changeOrigin: true,
      },
      '/sitemap.xml': {
        target: proxyTarget,
        changeOrigin: true,
      },
      '/robots.txt': {
        target: proxyTarget,
        changeOrigin: true,
      },
    },
  },
});
