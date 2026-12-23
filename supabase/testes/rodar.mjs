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
  VITE_CONTAS: 'sim',
};
const PARTES = {
  servidor: 'pnpm exec vitest run --config vitest.servidor.config.ts',
  telas: 'pnpm exec playwright test --config playwright.servidor.config.ts',
};
/**
 * Logo depois de ligar, o serviço de contas ainda não achou o nosso modelo de e-mail e manda o
 * padrão, sem código. Ele tenta de novo em 10 segundos. Espera a primeira carta certa.
 */
async function esperarCorreio() {
  for (const limite = Date.now() + 60_000; Date.now() < limite;) {
    const email = `aquecer-${Date.now()}@exemplo.test`;
    await fetch(`${API_URL}/auth/v1/otp`, {
      method: 'POST',
      headers: { apikey: ANON_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    await new Promise((ok) => setTimeout(ok, 1000));
    const busca = await fetch(
      `${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`,
    );
    const { messages } = await busca.json();
    if (/\b\d{6}\b/.test(messages[0]?.Snippet ?? '')) return;
    await new Promise((ok) => setTimeout(ok, 1000));
  }
  throw new Error('O e-mail com o código não chegou em um minuto.');
}
await esperarCorreio();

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
