// Lê o endereço e a chave do Supabase local e roda os testes do servidor e as telas com eles.
import { execSync, spawn } from 'node:child_process';

const { API_URL, ANON_KEY, MAILPIT_URL } = JSON.parse(
  execSync('supabase status --output-format json', {
    stdio: ['ignore', 'pipe', 'ignore'],
  }).toString(),
);
const env = {
  ...process.env,
  SUPABASE_URL: API_URL,
  SUPABASE_ANON_KEY: ANON_KEY,
  MAILPIT_URL,
  VITE_SUPABASE_URL: API_URL,
  VITE_SUPABASE_CHAVE: ANON_KEY,
};
const PARTES = {
  servidor: 'pnpm exec vitest run --config vitest.servidor.config.ts',
  telas: 'pnpm exec playwright test --config playwright.servidor.config.ts',
};
// Sem dizer a parte, roda as duas ao mesmo tempo: uma não depende da outra.
const pedida = PARTES[process.argv[2]];
const saidas = await Promise.all(
  (pedida ? [pedida] : Object.values(PARTES)).map(
    (comando) =>
      new Promise((ok) => {
        spawn(comando, { shell: true, stdio: 'inherit', env }).on('exit', (c) => ok(c ?? 1));
      }),
  ),
);
process.exit(Math.max(...saidas));
