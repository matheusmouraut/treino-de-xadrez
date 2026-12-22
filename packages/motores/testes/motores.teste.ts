import { FEN_INICIAL, lancesLegais, Partida } from '@xadrez/core';
import { afterAll, expect, test } from 'vitest';
import { conectarStockfish } from '../src/index.ts';
import referencia from './maia-referencia.json' with { type: 'json' };
import { maiaNoNode, stockfishNoNode } from './nos.ts';

// Respostas do código original em PyTorch, em 40 posições com histórico, dos dois lados.
test('o Maia convertido responde como o original', async () => {
  const maia = await maiaNoNode();
  for (const caso of referencia) {
    const partida = Partida.deLances(caso.lances);
    const { lances, esperado } = await maia.prever(partida, caso.rating, caso.rating);
    const p = new Map(lances.map((l) => [l.uci, l.p]));
    for (const [uci, valor] of Object.entries(caso.provaveis)) {
      expect(Math.abs((p.get(uci) ?? 0) - valor), `${uci} em ${partida.fen}`).toBeLessThan(0.003);
    }
    const [, empate = 0, vitoria = 0] = caso.resultado;
    expect(esperado).toBeCloseTo(vitoria + empate / 2, 2);
  }
});

// O pacote só abre um motor por processo no Node.
const canal = stockfishNoNode();
const motor = conectarStockfish(canal);
afterAll(() => canal.encerrar());

test('o Stockfish limitado devolve lance legal e atende pedidos em fila', async () => {
  const stockfish = await motor;
  const lances = ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5'];
  const pedidos = [2400, 2800].map((elo) =>
    stockfish.escolher({ fenInicial: FEN_INICIAL, lances, elo, profundidade: 8 }),
  );
  const legais = lancesLegais(Partida.deLances(lances).posicao);
  for (const resposta of await Promise.all(pedidos)) {
    expect(legais).toContain(resposta.lance);
    expect(resposta.esperado).toBeGreaterThan(0.3);
    expect(resposta.esperado).toBeLessThan(0.8);
  }
});

test('posição difícil no nível mais alto não passa do teto de busca', async () => {
  const stockfish = await motor;
  // Sem o teto, esta levou 4,8 s na profundidade 14.
  const fenInicial = 'r1b1k2r/pppnq1pp/3p1n2/4pPN1/P1P3PP/5P2/P4K2/R1BQ1B1R w kq - 1 16';
  const inicio = performance.now();
  await stockfish.escolher({ fenInicial, lances: [], elo: 2952, profundidade: 40 });
  expect(performance.now() - inicio).toBeLessThan(3000);
});
