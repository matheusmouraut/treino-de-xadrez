import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import app from '../../config/app.json' with { type: 'json' };

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'dados-do-app',
      transformIndexHtml: (html) =>
        html.replaceAll('%APP_NOME%', app.nome).replaceAll('%APP_DESCRICAO%', app.descricao),
    },
  ],
  server: { port: 5180, strictPort: true, proxy: { '/api': 'http://127.0.0.1:3180' } },
});
