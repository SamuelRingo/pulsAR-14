import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';

// NOTE on GitHub Pages:
// If this repo is deployed at https://<user>.github.io/<repo-name>/
// set `base` below to '/<repo-name>/' before running `npm run build` for deploy.
// For local dev (npm run dev) keep it as './' — basicSsl gives you HTTPS so
// WebXR camera permissions work when you open https://<your-LAN-ip>:5173 on your phone.
export default defineConfig({
  base: './',
  plugins: [basicSsl()],
  server: {
    https: true,
    host: true, // expose on LAN so your Android phone can reach it
  },
  build: {
    outDir: 'dist',
    assetsInlineLimit: 0, // keep .glb/.mp3 as separate files, don't base64-inline them
  },
});
