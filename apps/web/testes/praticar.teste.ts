import type { LancesDosJogadores } from '@xadrez/content';
import base from '@xadrez/content/lances-dos-jogadores.json' with { type: 'json' };
import { montarArvore, Partida } from '@xadrez/core';
import { expect, test } from 'vitest';
import { lanceDoRival, respostasDo } from '../src/treino/praticar.ts';

const jogadores = base as unknown as LancesDosJogadores;
const caro = montarArvore('black', [
  { id: 'caro', cor: 'black', linhas: [{ id: 'l', lances: ['e2e4', 'c7c6', 'd2d4', 'd7d5'] }] },
]);
const sortear = (partida: Partida, vezes = 200) => {
  const contas = new Map<string, number>();
  for (let i = 0; i < vezes; i++) {
    const acaso = () => (i + 0.5) / vezes;
    const lance = lanceDoRival({ arvore: caro, partida, base: jogadores, faixa: null, acaso });
    if (lance) contas.set(lance.uci, (contas.get(lance.uci) ?? 0) + 1);
  }
  return contas;
};

test('o primeiro lance do rival leva ao repertório; os seguintes seguem a frequência', () => {
  expect([...sortear(Partida.nova()).keys()]).toEqual(['e2e4']);
  expect(respostasDo(caro, Partida.deLances(['e2e4']).fen)).toEqual(['c7c6']);
  const segundos = sortear(Partida.deLances(['e2e4', 'c7c6']));
  // Também saem lances que o repertório não cobre, e o mais jogado sai mais.
  expect(segundos.size).toBeGreaterThan(2);
  expect(segundos.get('d2d4')).toBe(Math.max(...segundos.values()));
});

test('sem contagem, o rival segue as linhas; sem linhas, o treino acaba', () => {
  const lances = ['a2a4', 'h7h5', 'h2h4', 'a7a5', 'a1a3', 'h8h6', 'h1h3', 'a8a6'];
  const partida = Partida.deLances(lances);
  const rara = montarArvore('black', [
    { id: 'x', cor: 'black', linhas: [{ id: 'x', lances: [...lances, 'g2g3'] }] },
  ]);
  const pedido = { partida, base: jogadores, faixa: null, acaso: () => 0 };
  expect(lanceDoRival({ ...pedido, arvore: rara })).toEqual({ uci: 'g2g3', parte: null });
  expect(lanceDoRival({ ...pedido, arvore: caro })).toBeNull();
});
