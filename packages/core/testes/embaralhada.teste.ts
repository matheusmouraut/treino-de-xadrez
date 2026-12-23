import { expect, test } from 'vitest';
import {
  contarPosicoes,
  FEN_INICIAL,
  fileiraSorteada,
  lancesDe960,
  lancesEm960,
  lancesLegais,
  lerLance,
  paraPgn,
  Partida,
  pedeChess960,
  roquesDe960,
} from '../src/index.ts';

test('fileira sorteada: peças completas, bispos em cores diferentes e rei entre as torres', () => {
  const vistas = new Set<string>();
  for (let i = 0; i < 400; i++) {
    const fen = fileiraSorteada();
    const [pretas = '', , , , , , , resto = ''] = fen.split('/');
    expect([...pretas].sort().join('')).toBe('bbknnqrr');
    expect(resto).toBe(`${pretas.toUpperCase()} w KQkq - 0 1`);
    expect((pretas.indexOf('b') + pretas.lastIndexOf('b')) % 2).toBe(1);
    expect(pretas.replace(/[^rk]/g, '')).toBe('rkr');
    expect(Partida.nova(fen).fen).toBe(fen);
    vistas.add(pretas);
  }
  expect(vistas.size).toBeGreaterThan(250);
});

// Contagens publicadas em https://www.chessprogramming.org/Chess960_Perft_Results
test('as regras do Chess960 batem com contagens conhecidas', () => {
  const fens: [string, number[]][] = [
    ['bqnb1rkr/pp3ppp/3ppn2/2p5/5P2/P2P4/NPP1P1PP/BQ1BNRKR w HFhf - 2 9', [21, 528, 12189]],
    ['2nnrbkr/p1qppppp/8/1ppb4/6PP/3PP3/PPP2P2/BQNNRBKR w HEhe - 1 9', [21, 807, 18002]],
  ];
  for (const [fen, contas] of fens)
    contas.forEach((n, i) => expect(contarPosicoes(fen, i + 1), fen).toBe(n));
});

test('roque do Chess960: rei toma torre no lance, casas comuns no fim', () => {
  // Rei em f1, torres em b1 e g1: no pequeno, rei e torre trocam de lugar.
  const partida = Partida.nova('1r3kr1/pppppppp/8/8/8/8/PPPPPPPP/1R3KR1 w KQkq - 0 1');
  expect(pedeChess960(partida.fenInicial)).toBe(true);
  expect(roquesDe960(partida).sort()).toEqual(['f1b1', 'f1g1']);
  expect(partida.destinos().get('f1')).toEqual(expect.arrayContaining(['b1', 'g1', 'e1']));
  const pequeno = partida.jogar('f1g1');
  expect(pequeno.lances[0]).toMatchObject({ san: 'O-O', uci: 'f1g1' });
  expect(pequeno.lances[0]?.captura).toBeUndefined();
  expect(pequeno.fen).toBe('1r3kr1/pppppppp/8/8/8/8/PPPPPPPP/1R3RK1 b kq - 1 1');
  const grande = partida.jogar(lerLance(partida.posicao, '0-0-0') ?? '');
  expect(grande.fen).toBe('1r3kr1/pppppppp/8/8/8/8/PPPPPPPP/2KR2R1 b kq - 1 1');
  // O passo comum do rei continua sendo outro lance.
  expect(partida.jogar('f1e1').lances[0]?.san).toBe('Ke1');
  expect(lancesLegais(partida.posicao)).toHaveLength(new Set(lancesLegais(partida.posicao)).size);
  const pgn = paraPgn(grande, {
    brancas: 'a',
    pretas: 'b',
    data: new Date(0),
    evento: 'c',
    fim: null,
  });
  expect(pgn).toContain('[Variant "Chess960"]');
});

test('traduz o roque entre o app e o motor', () => {
  // Rei em "e" com a torre da dama fora do canto: o pequeno se escreve do jeito comum.
  const partida = Partida.nova('1r2k2r/pppppppp/8/8/8/8/PPPPPPPP/1R2K2R w KQkq - 0 1');
  expect(lancesEm960(partida, ['e1g1', 'e8b8'])).toEqual(['e1h1', 'e8b8']);
  expect(lancesDe960(partida, ['e1h1', 'e8b8'])).toEqual(['e1g1', 'e8b8']);
  expect(pedeChess960(FEN_INICIAL)).toBe(false);
  expect(pedeChess960('4k3/8/8/8/8/8/8/4K3 w - - 0 1')).toBe(false);
});
