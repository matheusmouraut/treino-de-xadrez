import { expect, test } from 'vitest';
import { type Fato, fatosDaLinha, ganhoEm, Partida, posicaoDeFen } from '../src/index.ts';
import exercicios from './exercicios-lichess.json' with { type: 'json' };

// Temas marcados pelo Lichess (CC0), sem relação com este código. O mínimo é a taxa medida ao
// escrever o detector: piorar reprova.
const TEMAS: Record<string, { minimo: number; confere: (f: Fato) => boolean }> = {
  mateIn1: { minimo: 1, confere: (f) => f.tipo === 'mate' && f.em === 1 },
  mateIn2: { minimo: 1, confere: (f) => f.tipo === 'mate' && f.em === 2 },
  backRankMate: { minimo: 1, confere: (f) => f.tipo === 'mate' && f.ultimaFileira },
  hangingPiece: { minimo: 1, confere: (f) => f.tipo === 'peca-solta' },
  fork: { minimo: 0.98, confere: (f) => f.tipo === 'garfo' },
  skewer: { minimo: 0.95, confere: (f) => f.tipo === 'espeto' },
  trappedPiece: { minimo: 0.93, confere: (f) => f.tipo === 'presa' },
  discoveredAttack: { minimo: 0.88, confere: (f) => f.tipo === 'descoberto' },
  pin: { minimo: 0.88, confere: (f) => f.tipo === 'cravada' },
};

const casos = exercicios.map(({ fen, lances, temas }) => {
  const [anterior = '', ...linha] = lances.split(' ');
  const { posicao } = Partida.nova(fen).jogar(anterior);
  return { temas, posicao, linha, fatos: fatosDaLinha(posicao, linha).map((f) => f.fato) };
});

test.each(Object.entries(TEMAS))('acha %s onde o Lichess marcou', (tema, { minimo, confere }) => {
  const marcados = casos.filter((c) => c.temas.includes(tema));
  expect(marcados.length).toBeGreaterThanOrEqual(16);
  const achados = marcados.filter((c) => c.fatos.some(confere)).length;
  expect(achados / marcados.length).toBeGreaterThanOrEqual(minimo);
});

test('mate só é anunciado quando existe', () => {
  const falsos = casos.filter(
    (c) => !c.temas.some((t) => t.startsWith('mateIn')) && c.fatos.some((f) => f.tipo === 'mate'),
  );
  // Mates em 3 ou mais existem na coleção sem a marca de 1 ou 2.
  expect(falsos.every((c) => c.fatos.some((f) => f.tipo === 'mate' && f.em >= 3))).toBe(true);
});

test('conta trocas até o fim, com cravada e peça que chega por trás', () => {
  const em = (fen: string, casa: number) => ganhoEm(posicaoDeFen(fen), casa);
  // Peão em e5 defendido por peão: torre não toma.
  expect(em('4k3/8/3p4/4p3/8/8/8/4RK2 w - - 0 1', 36)).toBe(0);
  // Duas torres contra uma defesa: ganha o peão.
  expect(em('4k3/8/3b4/4p3/8/8/4R3/4RK2 w - - 0 1', 36)).toBe(0);
  expect(em('4k3/8/8/4n3/8/8/4R3/4RK2 w - - 0 1', 36)).toBe(3);
  // O defensor está cravado no rei e não pode retomar.
  expect(em('3k4/3n4/8/2b5/8/8/3R4/2R4K w - - 0 1', 34)).toBe(3);
});

test('linha com roque não confunde o detector', () => {
  const inicio = Partida.deLances('e2e4 e7e5 g1f3 b8c6 f1c4 f8c5'.split(' ')).posicao;
  expect(fatosDaLinha(inicio, ['e1g1', 'g8f6', 'd2d3'])).toEqual([]);
});
