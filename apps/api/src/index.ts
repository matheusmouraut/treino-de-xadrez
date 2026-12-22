import pg from 'pg';
import { criarServidor } from './servidor.ts';

const LIMITE_MS = 2000;
const enderecoMaia = process.env.MAIA_URL ?? 'http://localhost:8180';

const banco = new pg.Pool({
  connectionString: process.env.BANCO_URL ?? 'postgres://xadrez@localhost:5432/xadrez',
  connectionTimeoutMillis: LIMITE_MS,
  query_timeout: LIMITE_MS,
});

const servidor = criarServidor(
  {
    banco: () => banco.query('select 1'),
    maia: async () => {
      const resposta = await fetch(`${enderecoMaia}/saude`, {
        signal: AbortSignal.timeout(LIMITE_MS),
      });
      if (!resposta.ok) throw new Error(`Maia respondeu ${resposta.status}`);
    },
  },
  { logger: true },
);

banco.on('error', (erro) => servidor.log.warn(erro, 'conexão com o banco caiu'));

for (const sinal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(sinal, () => {
    void servidor
      .close()
      .then(() => banco.end())
      .then(() => process.exit(0));
  });
}

await servidor.listen({
  port: Number(process.env.PORTA ?? 3180),
  host: process.env.ENDERECO ?? '127.0.0.1',
});
