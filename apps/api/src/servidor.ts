import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';

export type Situacao = 'ok' | 'fora';
export type Saude = { api: 'ok'; banco: Situacao; maia: Situacao };
export type Verificacoes = { banco: () => Promise<unknown>; maia: () => Promise<unknown> };

const situacao = (verificar: () => Promise<unknown>): Promise<Situacao> =>
  verificar().then(
    () => 'ok',
    () => 'fora',
  );

export function criarServidor(
  verificacoes: Verificacoes,
  opcoes: FastifyServerOptions = {},
): FastifyInstance {
  const servidor = Fastify(opcoes);

  servidor.get('/api/saude', async (): Promise<Saude> => {
    const [banco, maia] = await Promise.all([
      situacao(verificacoes.banco),
      situacao(verificacoes.maia),
    ]);
    return { api: 'ok', banco, maia };
  });

  return servidor;
}
