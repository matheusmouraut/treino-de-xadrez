import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['{apps,packages}/*/testes/**/*.teste.ts'], testTimeout: 30_000 },
});
