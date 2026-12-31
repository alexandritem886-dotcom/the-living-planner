import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages project sites live under /<repo>/, so every public URL is derived from this base.
function normalizeBase(value: string | undefined): string {
  const trimmed = (value ?? '').trim().replace(/^\/+|\/+$/g, '');
  return trimmed ? `/${trimmed}/` : '/';
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const base = normalizeBase(env.VITE_BASE);
  const icon = (file: string) => `${base}icons/${file}`;
  const shortcutIcon = [{ src: icon('icon-192.png'), sizes: '192x192', type: 'image/png' }];

  return {
    base,
    plugins: [
      react(),
      VitePWA({
        registerType: 'prompt',
        // These PNGs are not referenced by the manifest, or are unreachable from the public folder once the manifest uses the base path.
        includeAssets: [
          'apple-touch-icon.png',
          'icons/favicon-32.png',
          'icons/icon-192.png',
          'icons/icon-512.png',
          'icons/icon-maskable-192.png',
          'icons/icon-maskable-512.png',
        ],
        includeManifestIcons: false,
        manifest: {
          id: base,
          name: 'The Living Planner',
          short_name: 'Living Planner',
          description: 'A long-term personal operating system for planning, learning, reflecting and growing.',
          lang: 'en',
          dir: 'ltr',
          start_url: base,
          scope: base,
          display: 'standalone',
          orientation: 'any',
          theme_color: '#b98ac9',
          background_color: '#fbf7fb',
          categories: ['productivity', 'lifestyle', 'education'],
          icons: [
            { src: icon('icon-192.png'), sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: icon('icon-512.png'), sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: icon('icon-maskable-192.png'), sizes: '192x192', type: 'image/png', purpose: 'maskable' },
            { src: icon('icon-maskable-512.png'), sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
          shortcuts: [
            {
              name: 'Daily Planner',
              short_name: 'Today',
              description: 'Plan today’s time blocks, priorities and routines.',
              url: `${base}daily`,
              icons: shortcutIcon,
            },
            {
              name: 'Calendar',
              short_name: 'Calendar',
              description: 'See events, deadlines and routine rhythm at a glance.',
              url: `${base}calendar`,
              icons: shortcutIcon,
            },
            {
              name: 'Journal',
              short_name: 'Journal',
              description: 'Write a dated reflection or idea.',
              url: `${base}journal`,
              icons: shortcutIcon,
            },
            {
              name: 'Surprise Drawer',
              short_name: 'Surprise',
              description: 'Draw a curiosity prompt, challenge or reflection.',
              url: `${base}surprise`,
              icons: shortcutIcon,
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,svg,woff,woff2}'],
          // Relative to the service worker's scope, so offline navigation works under any base path.
          navigateFallback: 'index.html',
          importScripts: ['sw-notify.js'],
          cleanupOutdatedCaches: true,
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          runtimeCaching: [
            {
              // Supabase is optional and must never serve stale planner data from cache.
              urlPattern: /^https:\/\/[^/]+\.supabase\.co\/.*/i,
              handler: 'NetworkOnly',
            },
          ],
        },
        devOptions: { enabled: false },
      }),
    ],
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: './src/test/setup.ts',
      css: false,
    },
  };
});
