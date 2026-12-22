import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'testes-tela',
  testMatch: '**/*.tela.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  use: { baseURL: 'http://localhost:5180', locale: 'pt-BR' },
  webServer: {
    command: 'pnpm --filter web dev',
    url: 'http://localhost:5180',
    reuseExistingServer: !process.env.CI,
  },
});
