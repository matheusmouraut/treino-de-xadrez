import { EXEMPLOS_DE_PLANO } from '@xadrez/content';
import { chance, Partida } from '@xadrez/core';
import { expect, test } from 'vitest';
import { conectarStockfish } from '../src/index.ts';
import { stockfishNoNode } from './nos.ts';

test('nenhum exemplo de plano ensina lance ruim', async () => {
  const motor = await conectarStockfish(stockfishNoNode());
  const nota = async (p: Partida) => {
    const [a] = await motor.analisar({
      fenInicial: p.fenInicial,
      lances: p.ucis,
      linhas: 1,
      tetoMs: 20_000,
      nos: 150_000,
      profundidade: 30,
    });
    return a ? chance(a.nota) : 100;
  };
  const ruins: string[] = [];
  for (const [id, e] of Object.entries(EXEMPLOS_DE_PLANO)) {
    const inicio = e.inicio.startsWith('FEN ')
      ? e.inicio.slice(4)
      : e.inicio.split(' ').reduce((p, san) => p.jogarSan(san), Partida.nova()).fen;
    let p = Partida.nova(inicio);
    let antes = await nota(p);
    for (const san of e.lances.split(' ')) {
      const minha = p.vez === e.cor;
      p = p.jogarSan(san);
      const depois = await nota(p);
      const perda = antes - (100 - depois);
      if (perda > (minha ? 8 : 15)) ruins.push(`${id} ${san} ${perda.toFixed(0)}`);
      antes = depois;
    }
  }
  expect(ruins).toEqual([]);
}, 120_000);
