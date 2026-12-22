import { describe, expect, test } from 'vitest';
import { contarPosicoes, FEN_INICIAL, FenInvalido, posicaoDeFen } from '../src/index.ts';

// Posições e contagens de https://www.chessprogramming.org/Perft_Results
const POSICOES: [nome: string, fen: string, contagens: number[]][] = [
  ['inicial', FEN_INICIAL, [20, 400, 8902, 197281]],
  [
    'Kiwipete',
    'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
    [48, 2039, 97862, 4085603],
  ],
  ['posição 3', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238]],
  [
    'posição 4',
    'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1',
    [6, 264, 9467, 422333],
  ],
  [
    'posição 5',
    'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8',
    [44, 1486, 62379, 2103487],
  ],
  [
    'posição 6',
    'r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10',
    [46, 2079, 89890, 3894594],
  ],
];

describe('regras', () => {
  test.each(POSICOES)('perft até profundidade 4: %s', (_nome, fen, contagens) => {
    expect(contagens.map((_, i) => contarPosicoes(fen, i + 1))).toEqual(contagens);
  });

  test('recusa FEN sem os dois reis', () => {
    expect(() => posicaoDeFen('8/8/8/8/8/8/8/K7 w - - 0 1')).toThrow(FenInvalido);
  });
});
