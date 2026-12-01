import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';

// NOTE on GitHub Pages:
// This repo (pulsAR-14) deploys as a PROJECT page at:
//   https://samuelringo.github.io/pulsAR-14/
// That means production builds need base: '/pulsAR-14/' — NOT './' or '/' —
// otherwise the browser requests /src/main.js directly (which only exists
// while the Vite dev server is running) and GitHub Pages returns its 404
// HTML page instead, causing the "disallowed MIME type: text/html" error.
// For local dev (npm run dev) keep it as './' — basicSsl gives you HTTPS so
// WebXR camera permissions work when you open https://<your-LAN-ip>:5173 on your phone.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/pulsAR-14/' : './',
  plugins: [basicSsl()],
  server: {
    https: true,
    host: true, // expose on LAN so your Android phone can reach it
  },
  build: {
    outDir: 'dist',
    assetsInlineLimit: 0, // keep .glb/.mp3 as separate files, don't base64-inline them
  },
}));
