import 'fake-indexeddb/auto';
import type { Fim } from '@xadrez/core';
import { beforeEach, expect, test } from 'vitest';
import { apagarTudo, banco, forcaEm, responder, terminarPartida } from '../src/dados/banco.ts';
import { pgnDe } from '../src/dados/exportar.ts';
import { novoRegistro } from '../src/jogo/controle.ts';

const GANHEI: Fim = { resultado: '1-0', motivo: 'desistência' };
const partida = (modo: 'seria' | 'livre') => ({
  ...novoRegistro({
    personagem: 'nair',
    rating: 800,
    cor: 'white',
    ritmo: { base: 600_000, acrescimo: 0 },
    modo,
  }),
  lances: ['e2e4', 'e7e5'],
  relogios: [590_000, 595_000],
});

beforeEach(apagarTudo);

test('partida séria muda a força do ritmo, uma vez só', async () => {
  await responder({ experiencia: 'as-vezes' });
  expect((await forcaEm('rápida')).rating).toBe(800);
  const registro = partida('seria');
  await terminarPartida(registro, GANHEI);
  await terminarPartida(registro, GANHEI);
  const depois = await forcaEm('rápida');
  expect(depois.partidas).toBe(1);
  expect(depois.rating).toBeGreaterThan(850);
  expect(await banco.eventos.where('tipo').equals('partida-terminada').count()).toBe(1);
});

test('partida livre fica registrada, mas não muda a força', async () => {
  await terminarPartida(partida('livre'), GANHEI);
  expect(await banco.forcas.count()).toBe(0);
  expect(await banco.eventos.count()).toBe(1);
});

test('PGN identifica o bot', async () => {
  const pgn = pgnDe({ ...partida('seria'), fim: GANHEI });
  expect(pgn).toContain('[Black "Nair 800 (bot)"]');
  expect(pgn).toContain('1. e4 { [%clk 0:09:50] } 1... e5');
});
