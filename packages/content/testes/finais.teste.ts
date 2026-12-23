import { chance, Partida } from '@xadrez/core';
import { conectarStockfish, type Stockfish } from '../../motores/src/index.ts';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { stockfishNoNode } from '../../motores/testes/nos.ts';
import { FINAIS } from '../src/estudo.ts';

const canal = stockfishNoNode();
let motor: Stockfish;
beforeAll(async () => {
  motor = await conectarStockfish(canal);
});
afterAll(() => canal.encerrar());

const nota = async (partida: Partida, nos: number) => {
  const [linha] = await motor.analisar({
    fenInicial: partida.fenInicial,
    lances: partida.ucis,
    linhas: 1,
    tetoMs: 8000,
    nos,
    profundidade: 30,
  });
  return chance(linha?.nota ?? { cp: 0 });
};

// As 19 posições foram conferidas na tabela de finais do Lichess, as 11 primeiras em 22/12/2026 e as
// outras em 23/12/2026: metas exatas.
test('a meta de cada final é possível, segundo o motor', async () => {
  const erros: string[] = [];
  for (const f of FINAIS) {
    const partida = Partida.nova(f.fen);
    expect(partida.vez).toBe(f.cor);
    const c = await nota(partida, 1_000_000);
    if (f.meta === 'vencer' ? c < 70 : Math.abs(c - 50) > 12)
      erros.push(`${f.id}: ${c.toFixed(0)}`);
  }
  expect(erros).toEqual([]);
}, 120_000);
