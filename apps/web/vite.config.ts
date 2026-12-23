import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import app from '../../config/app.json' with { type: 'json' };

export default defineConfig({
  // Relativo: o mesmo build serve no Docker e na subpasta do GitHub Pages.
  base: './',
  plugins: [
    react(),
    {
      name: 'dados-do-app',
      transformIndexHtml: (html) =>
        html.replaceAll('%APP_NOME%', app.nome).replaceAll('%APP_DESCRICAO%', app.descricao),
    },
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: app.nome,
        short_name: app.nome,
        description: app.descricao,
        lang: 'pt-BR',
        display: 'standalone',
        start_url: './',
        scope: './',
        background_color: '#131b26',
        theme_color: '#131b26',
        icons: [
          { src: 'icone.svg', sizes: 'any', type: 'image/svg+xml' },
          { src: 'icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{html,js,css,woff2,svg,txt,webp}'],
        // Os motores entram no cache "motores" na primeira partida. Ver src/motores/arquivos.ts.
        globIgnores: ['**/stockfish*', '**/*.tsv', '**/pdf*.js'],
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /\/assets\/(stockfish|maia3|ort-wasm)/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'motores' },
          },
          {
            // Só quem abre um PDF baixa o leitor.
            urlPattern: ({ url }) => /\/assets\/pdf[^/]*\.m?js$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'pdf' },
          },
          {
            urlPattern: ({ url }) => /\/assets\/\d+-[^/]+\.tsv$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'exercicios' },
          },
        ],
      },
    }),
  ],
  worker: { format: 'es' },
  build: { target: 'es2023', license: { fileName: 'licencas.txt' } },
  server: { port: 5180, strictPort: true, proxy: { '/api': 'http://127.0.0.1:3180' } },
  preview: { port: 5181, strictPort: true },
});
