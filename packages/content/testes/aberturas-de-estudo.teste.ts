import { chance, Partida } from '@xadrez/core';
import { conectarStockfish, type Stockfish } from '../../motores/src/index.ts';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { stockfishNoNode } from '../../motores/testes/nos.ts';
import { aberturasDeEstudo } from '../src/estudo.ts';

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

test('toda linha termina no lance de quem estuda ou logo depois, e em posição jogável', async () => {
  const ruins: string[] = [];
  const ids = new Set<string>();
  for (const { cor, nome, linhas } of aberturasDeEstudo()) {
    for (const linha of linhas) {
      ids.add(linha.id);
      const partida = Partida.deLances(linha.lances);
      const daVez = await nota(partida, 300_000);
      const minha = partida.vez === cor ? daVez : 100 - daVez;
      if (minha < 40) ruins.push(`${nome}, ${linha.nome}: ${minha.toFixed(0)}`);
      if (minha > 75) ruins.push(`${nome}, ${linha.nome}: o rival joga mal (${minha.toFixed(0)})`);
    }
  }
  expect(ids.size).toBe(aberturasDeEstudo().flatMap((a) => a.linhas).length);
  expect(ruins).toEqual([]);
}, 120_000);
