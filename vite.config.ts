import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      disable: Boolean(process.env.TAURI_ENV_PLATFORM),
      registerType: 'autoUpdate',
      includeAssets: ['logo.svg', 'favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Stash',
        short_name: 'Stash',
        description: 'Open-source Todoist alternative. Your tasks sync through your own Google Drive.',
        theme_color: '#1f1f1f',
        background_color: '#1f1f1f',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { navigateFallbackDenylist: [/^\/auth\//] },
    }),
  ],
})
