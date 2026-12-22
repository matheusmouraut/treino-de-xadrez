import { defineConfig } from '@playwright/test';

// Testa a versão final, a mesma que vai para o contêiner, porque o modo sem internet só existe nela.
export default defineConfig({
  testDir: 'testes-tela',
  testMatch: '**/*.tela.ts',
  fullyParallel: true,
  // O Maia ocupa um núcleo por página: trabalhadores demais distorcem os tempos.
  workers: process.env.CI ? 2 : 6,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  forbidOnly: !!process.env.CI,
  use: { baseURL: 'http://localhost:5181', locale: 'pt-BR' },
  projects: [
    { name: 'app', testIgnore: '**/toque.tela.ts' },
    // Sozinho no fim, para nada disputar o processador durante a medição.
    { name: 'toque', testMatch: '**/toque.tela.ts', dependencies: ['app'] },
  ],
  webServer: {
    command: 'pnpm build && pnpm --filter web exec vite preview',
    url: 'http://localhost:5181',
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
