import { FEN_INICIAL, lancesLegais, Partida } from '@xadrez/core';
import { expect, test } from 'vitest';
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

test('o Stockfish limitado devolve lance legal e atende pedidos em fila', async () => {
  const canal = stockfishNoNode();
  const stockfish = await conectarStockfish(canal);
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
  canal.encerrar();
});
