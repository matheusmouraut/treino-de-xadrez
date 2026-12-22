import { describe, expect, test } from 'vitest';
import {
  fimPorTempo,
  lancePorExtenso,
  LanceIlegal,
  lancesLegais,
  lerLance,
  material,
  paraPgn,
  Partida,
  posicaoDeFen,
} from '../src/index.ts';

const jogar = (texto: string, fen?: string) => Partida.deLances(texto.split(' '), fen);

describe('partida', () => {
  test('mate do louco', () => {
    const partida = jogar('f2f3 e7e5 g2g4 d8h4');
    expect(partida.fim()).toEqual({ resultado: '0-1', motivo: 'mate' });
    expect(partida.lances.at(-1)?.san).toBe('Qh4#');
  });

  test('roque sai como o rei anda e aceita as duas escritas', () => {
    const antes = 'e2e4 e7e5 g1f3 g8f6 f1c4 f8c5';
    for (const roque of ['e1g1', 'e1h1']) {
      const lance = jogar(`${antes} ${roque}`).lances.at(-1);
      expect(lance).toEqual({ uci: 'e1g1', san: 'O-O', cor: 'white' });
    }
  });

  test('captura en passant conta como peão', () => {
    expect(jogar('e2e4 a7a6 e4e5 d7d5 e5d6').lances.at(-1)?.captura).toBe('pawn');
  });

  test.each([
    ['afogamento', '7k/8/6K1/8/8/8/8/5Q2 w - - 0 1', 'f1f7'],
    ['material insuficiente', '8/8/8/8/8/4k3/4p3/4K3 w - - 0 1', ''],
    ['50 lances', '4k3/8/8/8/8/8/8/R3K3 w - - 99 80', 'a1a2'],
    ['repetição', undefined, 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8'],
  ])('empate por %s', (motivo, fen, lances) => {
    if (motivo === 'material insuficiente') {
      const partida = Partida.nova('8/8/8/8/8/4k3/8/4K1N1 w - - 0 1');
      expect(partida.fim()?.motivo).toBe(motivo);
      return;
    }
    expect(jogar(lances, fen).fim()).toEqual({ resultado: '1/2-1/2', motivo });
  });

  test('duas repetições ainda não empatam', () => {
    expect(jogar('g1f3 g8f6 f3g1 f6g8').fim()).toBeNull();
  });

  test('recusa lance ilegal e não muda a partida', () => {
    const partida = Partida.nova();
    expect(() => partida.jogar('e2e5')).toThrow(LanceIlegal);
    expect(() => partida.jogar('xx')).toThrow(LanceIlegal);
    expect(partida.lances).toHaveLength(0);
  });

  test('voltar devolve a posição anterior', () => {
    const partida = jogar('e2e4 e7e5 g1f3');
    expect(partida.voltar(2).fen).toBe(jogar('e2e4').fen);
    expect(partida.voltar(99).lances).toHaveLength(0);
  });

  test('tempo esgotado empata se o rival só tem o rei', () => {
    const partida = Partida.nova('4k3/8/8/8/8/8/P7/4K3 w - - 0 1');
    expect(fimPorTempo(partida, 'white').resultado).toBe('1/2-1/2');
    expect(fimPorTempo(partida, 'black').resultado).toBe('1-0');
  });

  test('lances legais incluem as quatro promoções', () => {
    const lances = lancesLegais(posicaoDeFen('7k/P7/8/8/8/8/8/K7 w - - 0 1'));
    expect(lances.filter((l) => l.startsWith('a7a8'))).toEqual([
      'a7a8q',
      'a7a8r',
      'a7a8b',
      'a7a8n',
    ]);
  });

  test('material a mais', () => {
    const { aMais, vantagem } = material(posicaoDeFen('4k3/8/8/8/8/8/P7/R3K2n w - - 0 1'));
    expect(vantagem).toBe(3);
    expect(aMais).toEqual({ white: ['pawn', 'rook'], black: ['knight'] });
  });
});

test.each([
  ['Cf3', 'g1f3'],
  ['Nf3', 'g1f3'],
  ['e4', 'e2e4'],
  ['g1f3', 'g1f3'],
  [' Cc3 ', 'b1c3'],
  ['Ce5', null],
  ['Rf3', null],
  ['', null],
])('lance digitado "%s"', (texto, uci) => {
  expect(lerLance(Partida.nova().posicao, texto)).toBe(uci);
});

test('lance digitado: roque, promoção em português e bispo contra peão b', () => {
  const roque = posicaoDeFen('4k3/8/8/8/8/8/8/4K2R w K - 0 1');
  for (const texto of ['0-0', 'O-O', 'o-o', 'e1g1']) expect(lerLance(roque, texto)).toBe('e1g1');
  const promocao = posicaoDeFen('7k/P7/8/8/8/8/8/K7 w - - 0 1');
  expect(lerLance(promocao, 'a8=D')).toBe('a7a8q');
  const b = posicaoDeFen('4k3/8/8/2p5/1P6/B7/8/4K3 w - - 0 1');
  expect(lerLance(b, 'bxc5')).toBe('b4c5');
  expect(lerLance(b, 'Bb2')).toBe('a3b2');
});

test.each([
  ['Nxf3+', 'cavalo toma em f3, xeque'],
  ['e4', 'peão para e4'],
  ['exd8=Q#', 'peão de e toma em d8, vira dama, xeque-mate'],
  ['Rad1', 'torre de a para d1'],
  ['O-O-O', 'roque grande'],
])('%s por extenso', (san, texto) => {
  expect(lancePorExtenso(san)).toBe(texto);
});

test('PGN com relógio', () => {
  const partida = jogar('f2f3 e7e5 g2g4 d8h4');
  const pgn = paraPgn(partida, {
    brancas: 'Você',
    pretas: 'Bot "X"',
    data: new Date(2026, 11, 22),
    evento: 'Treino',
    fim: partida.fim(),
    relogios: [299_000, 298_000, null, null],
  });
  expect(pgn).toContain('[Date "2026.12.22"]');
  expect(pgn).toContain('[Black "Bot \\"X\\""]');
  expect(pgn).toContain('1. f3 { [%clk 0:04:59] } 1... e5 { [%clk 0:04:58] } 2. g4 Qh4# 0-1');
});
