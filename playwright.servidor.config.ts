import { defineConfig } from '@playwright/test';

/** Telas que precisam do Supabase local. Rode com `pnpm test:servidor`, depois de `supabase start`. */
export default defineConfig({
  testDir: 'supabase/telas',
  testMatch: '**/*.tela.ts',
  fullyParallel: true,
  workers: 2,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  forbidOnly: !!process.env.CI,
  use: { baseURL: 'http://localhost:5182', locale: 'pt-BR' },
  webServer: {
    // Pasta própria: não troca a versão que as outras telas testam.
    command:
      'pnpm --filter web exec vite build --outDir dist-servidor && ' +
      'pnpm --filter web exec vite preview --outDir dist-servidor --port 5182',
    url: 'http://localhost:5182',
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
