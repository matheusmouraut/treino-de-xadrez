import 'fake-indexeddb/auto';
import { Partida } from '@xadrez/core';
import { beforeEach, expect, test } from 'vitest';
import { apagarTudo, banco } from '../src/dados/banco.ts';
import { novoRegistro } from '../src/jogo/controle.ts';
import { colocar, lerRepertorio, proximaDoRepertorio, tirar } from '../src/treino/repertorio.ts';

beforeEach(apagarTudo);
const brancas = async () => {
  const [lado] = await lerRepertorio();
  if (!lado) throw new Error('Sem lado');
  return lado;
};
const jogar = async (texto: string, id: string) =>
  banco.partidas.add({
    ...novoRegistro({ personagem: 'nair', rating: 800, cor: 'white', ritmo: null, modo: 'livre' }),
    id,
    lances: texto.split(' ').reduce((p, san) => p.jogarSan(san), Partida.nova()).ucis,
    fim: { resultado: '1-0', motivo: 'desistência' },
  });

test('colocar uma abertura tira só as que conflitam com ela', async () => {
  await colocar('italiana');
  await colocar('contra-siciliana');
  expect((await brancas()).escolhidas.map((a) => a.id)).toEqual(['italiana', 'contra-siciliana']);
  await colocar('gambito-da-dama');
  expect((await brancas()).escolhidas.map((a) => a.id)).toEqual(['gambito-da-dama']);
  await tirar('gambito-da-dama');
  expect((await brancas()).escolhidas).toEqual([]);
});

test('a linha que mais aparece nas partidas vem primeiro, e o buraco repetido é mostrado', async () => {
  await colocar('italiana');
  await jogar('e4 e5 Nf3 Nc6 Bc4 Be7 d4', 'a');
  await jogar('e4 c5 Nf3', 'b');
  expect((await brancas()).semResposta).toEqual([]);
  await jogar('e4 c5 d4', 'c');
  const lado = await brancas();
  expect(lado.semResposta).toMatchObject([
    { lances: ['e2e4', 'c7c5'], vezes: 2, aberturas: ['contra-siciliana'] },
  ]);
  expect((await proximaDoRepertorio())?.l.id).toBe('italiana-3');
});
