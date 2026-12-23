import { lancesLegais, Partida } from '@xadrez/core';
import { expect, test } from 'vitest';
import { lancesDosJogadores, type LancesDosJogadores } from '../src/index.ts';
import dados from '../src/lances-dos-jogadores.json' with { type: 'json' };

const base = dados as unknown as LancesDosJogadores;

test('os lances contados são legais e as partes não passam de um', () => {
  // Segue os três lances mais comuns de cada posição, por oito meios-lances.
  let agora = [Partida.nova()];
  let vistas = 0;
  for (let passo = 0; passo < 8; passo++) {
    agora = agora.flatMap((partida) => {
      const lances = lancesDosJogadores(base, partida.fen, null);
      if (lances.length) vistas++;
      const legais = lancesLegais(partida.posicao);
      for (const l of lances) {
        expect(legais, partida.fen).toContain(l.uci);
        expect(l.brancas + l.empates + l.pretas).toBe(l.vezes);
      }
      expect(lances.reduce((s, l) => s + l.parte, 0)).toBeLessThanOrEqual(1.0001);
      return lances.slice(0, 3).map((l) => partida.jogar(l.uci));
    });
  }
  expect(vistas).toBeGreaterThan(500);
});

test('as faixas somam o total, e posição rara não tem porcentagem', () => {
  const { fen } = Partida.nova();
  const e4 = (faixa: number | null) =>
    lancesDosJogadores(base, fen, faixa).find((l) => l.uci === 'e2e4')?.vezes ?? 0;
  expect(e4(0) + e4(1) + e4(2)).toBe(e4(null));
  expect(e4(null)).toBeGreaterThan(50_000);
  expect(lancesDosJogadores(base, '7k/8/8/8/8/8/8/R6K w - - 0 1', null)).toEqual([]);
});
