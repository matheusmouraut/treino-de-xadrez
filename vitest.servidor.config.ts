import { defineConfig } from 'vitest/config';

/** Testes contra o Supabase local. Antes: `supabase start`. */
export default defineConfig({
  test: { include: ['supabase/testes/**/*.teste.ts'], testTimeout: 30_000 },
});
