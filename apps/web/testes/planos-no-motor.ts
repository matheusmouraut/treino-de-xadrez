import { chance, type Cor, Partida, proximoPasso } from '@xadrez/core';
import { conectarStockfish } from '@xadrez/motores';
import { afterAll, beforeAll, expect, test } from 'vitest';
import referencia from '../../../packages/core/testes/planos-referencia.json' with { type: 'json' };
import { stockfishNoNode } from '../../../packages/motores/testes/nos.ts';
import { type Analista, conferirPlanos, PERDA_MAXIMA } from '../src/professor/pensar.ts';

export const PARTES = 4;

/** Uma parte das 60 posições por arquivo: cada um abre o próprio motor e rodam juntos. */
export function conferirParte(parte: number) {
  const canal = stockfishNoNode();
  let motor: Analista;
  beforeAll(async () => {
    motor = await conectarStockfish(canal);
  });
  afterAll(() => canal.encerrar());

  const posicoes = referencia
    .filter((_, i) => i % PARTES === parte)
    .map((r) => ({
      ...r,
      cor: r.cor as Cor,
      partida: r.fen
        ? Partida.nova(r.fen)
        : (r.lances as string).split(' ').reduce((p, san) => p.jogarSan(san), Partida.nova()),
    }));

  const perda = async (partida: Partida, soEstes: string[], tetoMs: number) => {
    const pedido = { fenInicial: partida.fenInicial, lances: partida.ucis, linhas: 1, tetoMs };
    const [livre] = await motor.analisar(pedido);
    const [plano] = await motor.analisar({ ...pedido, soEstes });
    return chance(livre?.nota ?? { cp: 0 }) - chance(plano?.nota ?? { mate: -1 });
  };

  test('nenhum plano oferecido perde mais de 5 pontos, conferido com mais tempo', async () => {
    const caros: string[] = [];
    let oferecidos = 0;
    let esperados = 0;
    for (const { partida, cor, plano: esperado } of posicoes) {
      const pedido = {
        fenInicial: partida.fenInicial,
        lances: partida.ucis,
        linhas: 1,
        tetoMs: 300,
      };
      const topo = chance((await motor.analisar(pedido))[0]?.nota ?? { cp: 0 });
      const ofertas = await conferirPlanos(motor, partida, cor, topo);
      if (ofertas.some((p) => p.id === esperado)) esperados++;
      for (const plano of ofertas) {
        oferecidos++;
        const lances = proximoPasso(plano, partida.posicao, cor)?.passo.lances(
          partida.posicao,
          cor,
        );
        const custo = await perda(partida, lances ?? [], 600);
        if (custo > PERDA_MAXIMA) caros.push(`${plano.id} ${custo.toFixed(1)} em ${partida.fen}`);
      }
    }
    console.log(
      `${oferecidos} planos oferecidos, ${esperados} de ${posicoes.length} com a ideia esperada`,
    );
    expect(caros).toEqual([]);
  }, 240_000);
}
