import { expect, test } from 'vitest';
import { type CompletaLichess, type EstadoLichess, salaDoLichess } from '../src/index.ts';

const estado = (parte: Partial<EstadoLichess>): EstadoLichess => ({
  moves: '',
  wtime: 600_000,
  btime: 600_000,
  status: 'started',
  ...parte,
});
const jogo: CompletaLichess = {
  id: 'abcdefgh',
  variant: { key: 'standard' },
  clock: { initial: 600_000, increment: 5000 },
  white: { id: 'ana', name: 'Ana', rating: 1500 },
  black: { id: null, name: null },
  state: estado({}),
};
const ler = (parte: Partial<EstadoLichess>) => salaDoLichess(jogo, estado(parte), 1, 1000);

test('partida em curso: lances, relógio e oferta de empate', () => {
  expect(ler({})).toMatchObject({ lances: [], desde: null, fim: null });
  expect(ler({ moves: 'e2e4' }).desde).toBeNull();
  expect(ler({ moves: 'e2e4 e7e5', wtime: 590_000, bdraw: true })).toMatchObject({
    lances: ['e2e4', 'e7e5'],
    restante: { white: 590_000, black: 600_000 },
    desde: 1000,
    empate: 'black',
    nomes: { white: 'Ana', black: 'Anônimo' },
    ritmo: { base: 600_000, acrescimo: 5000 },
  });
});

test('roque escrito como rei toma torre vira a escrita do app', () => {
  const moves = 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 e1h1';
  expect(ler({ moves }).lances.at(-1)).toBe('e1g1');
});

test('fins', () => {
  expect(ler({ moves: 'f2f3 e7e5 g2g4 d8h4', status: 'mate', winner: 'black' }).fim).toEqual({
    resultado: '0-1',
    motivo: 'mate',
  });
  expect(ler({ moves: 'e2e4 e7e5', status: 'resign', winner: 'white' }).fim).toEqual({
    resultado: '1-0',
    motivo: 'desistência',
  });
  expect(ler({ moves: 'e2e4', status: 'aborted' }).fim?.motivo).toBe('não informado');
  // Quem sai da partida perde, e o site só diz que acabou.
  expect(ler({ moves: 'e2e4 e7e5', status: 'timeout', winner: 'black' }).fim).toEqual({
    resultado: '0-1',
    motivo: 'não informado',
  });
});
