import 'fake-indexeddb/auto';
import { provasDosEventos, type Exercicio } from '@xadrez/core';
import { beforeEach, expect, test } from 'vitest';
import { apagarTudo, banco } from '../src/dados/banco.ts';
import { cicloAtual, concluirNoCiclo, encerrarCiclo, estadoDe } from '../src/treino/ciclos.ts';

const exercicios = [1, 2, 3].map((n): Exercicio => ({
  id: `fixo-${n}`,
  fen: '6k1/1r3ppp/8/8/8/8/5PPP/3R2K1 b - - 0 1',
  lances: ['b7b2', 'd1d8'],
  cor: 'white',
  temas: ['mate-em-1'],
  rating: 800,
}));

const ciclo = async () => {
  const atual = await cicloAtual();
  if (!atual) throw new Error('Sem ciclo');
  return atual;
};

beforeEach(async () => {
  await apagarTudo();
  await banco.ciclos.add({ id: 'c', criado: 1, exercicios, voltas: [] });
});

test('só a primeira volta conta no mapa e na força em tática', async () => {
  const volta = async () => {
    for (const e of exercicios) await concluirNoCiclo('c', e, { acertou: true, dicas: 0, ms: 9 });
  };
  await volta();
  const eventos = await banco.eventos.toArray();
  const forca = await banco.tatica.get('eu');
  expect(provasDosEventos(eventos)).toHaveLength(1);
  await volta();
  const depois = await banco.eventos.toArray();
  expect(depois).toHaveLength(6);
  expect(provasDosEventos(depois)).toEqual(provasDosEventos(eventos));
  expect(await banco.tatica.get('eu')).toEqual(forca);
  expect(estadoDe(await ciclo())).toMatchObject({ numero: 3, proxima: 0 });
});

test('dica não conta como certo, erro vai para a revisão, e encerrar guarda as voltas', async () => {
  const [a, b] = exercicios as [Exercicio, Exercicio];
  await concluirNoCiclo('c', a, { acertou: true, dicas: 1, ms: 9 });
  await concluirNoCiclo('c', b, { acertou: false, dicas: 0, ms: 9 });
  await encerrarCiclo('c');
  const atual = await ciclo();
  expect(atual.voltas[0]?.feitos.map((f) => f.certo)).toEqual([false, false]);
  expect(estadoDe(atual).ativo).toBe(false);
  expect((await banco.cartoes.toArray()).map((c) => c.id)).toEqual(['fixo-2']);
});
