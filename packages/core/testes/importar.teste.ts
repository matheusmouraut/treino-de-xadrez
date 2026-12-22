import { expect, test } from 'vitest';
import { corDe, lerChessCom, lerLichess, lerPgn, lerRitmo, nomesEm } from '../src/index.ts';

// Mesmo formato das respostas reais de dezembro de 2026, com nomes inventados.
const lichess = (mais: object = {}) =>
  JSON.stringify({
    id: 'abc12345',
    variant: 'standard',
    speed: 'rapid',
    createdAt: 1797947647609,
    lastMoveAt: 1797948547688,
    status: 'mate',
    players: {
      white: { user: { name: 'Fulana', id: 'fulana' }, rating: 1200 },
      black: { user: { name: 'Beltrano', id: 'beltrano' }, rating: 1190 },
    },
    winner: 'white',
    moves: 'e4 e5 Qh5 Nc6 Bc4 Nf6 Qxf7#',
    clocks: [60003, 60003, 59787, 59779, 59603, 59587, 59451],
    clock: { initial: 600, increment: 0, totalTime: 600 },
    ...mais,
  });

test('Lichess: lances, relógio, ritmo e fim', () => {
  const [p] = lerLichess(`${lichess()}\n`);
  expect(p).toMatchObject({
    id: 'lichess-abc12345',
    site: 'lichess',
    brancas: 'Fulana',
    ratings: { white: 1200, black: 1190 },
    ritmo: { base: 600_000, acrescimo: 0 },
    fim: { resultado: '1-0', motivo: 'mate' },
    quando: 1797948547688,
  });
  expect(p?.lances.at(-1)).toBe('h5f7');
  expect(p?.relogios[0]).toBe(600_030);
});

test('Lichess: partida em curso, variante e lance ilegal ficam de fora', () => {
  const linhas = [
    lichess({ status: 'started', winner: undefined }),
    lichess({ variant: 'chess960' }),
    lichess({ moves: 'e4 e5 Ke3 Nc6' }),
    lichess({ moves: 'e4' }),
  ];
  expect(lerLichess(linhas.join('\n'))).toEqual([]);
});

const pgn = (cabecalhos: string, lances: string) => `${cabecalhos}\n\n${lances}\n`;
const RELOGIO =
  '1. e4 {[%clk 0:09:58.3]} 1... e5 {[%clk 0:09:57]} 2. Nf3 {[%clk 0:09:50]} 2... Nc6 {[%clk 0:09:40]} 1-0';
const chesscom = (mais: object = {}) => ({
  uuid: '6ef96470-0000-11f1-91f8-000000000000',
  pgn: pgn(
    '[White "Fulana"]\n[Black "Beltrano"]\n[Result "1-0"]\n[TimeControl "600+5"]\n[Termination "Fulana won by resignation"]',
    RELOGIO,
  ),
  rules: 'chess',
  time_class: 'rapid',
  end_time: 1796096798,
  white: { username: 'Fulana', rating: 900, result: 'win' },
  black: { username: 'Beltrano', rating: 910, result: 'resigned' },
  ...mais,
});

test('Chess.com: motivo vem do lado que perdeu, e bala e variante ficam de fora', () => {
  const lidas = lerChessCom({
    games: [
      chesscom(),
      chesscom({ time_class: 'bullet' }),
      chesscom({ rules: 'chess960' }),
      chesscom({ pgn: undefined }),
    ],
  });
  expect(lidas).toHaveLength(1);
  expect(lidas[0]).toMatchObject({
    fim: { resultado: '1-0', motivo: 'desistência' },
    ritmo: { base: 600_000, acrescimo: 5000 },
    relogios: [598_300, 597_000, 590_000, 580_000],
    quando: 1796096798000,
  });
});

test('PGN: vários jogos, variações ignoradas, em andamento e posição montada de fora', () => {
  const texto = [
    pgn(
      '[White "A"]\n[Black "Eu"]\n[Date "2025.03.02"]\n[Result "0-1"]',
      '1. e4 (1. d4 d5) e5 2. Nf3 $1 Nc6 0-1',
    ),
    pgn('[White "Eu"]\n[Black "B"]\n[Result "*"]', '1. e4 e5 2. Nf3 Nc6 *'),
    pgn(
      '[White "Eu"]\n[Black "B"]\n[Result "1-0"]\n[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1"]',
      '1. e4 Kd7 2. e5 Ke6 1-0',
    ),
    pgn('[White "Eu"]\n[Black "C"]\n[Result "1/2-1/2"]', '1. d4 d5 2. c4 e6 1/2-1/2'),
  ].join('\n');
  const lidas = lerPgn(texto);
  expect(lidas.map((p) => p.pretas)).toEqual(['Eu', 'C']);
  expect(lidas[0]?.lances).toEqual(['e2e4', 'e7e5', 'g1f3', 'b8c6']);
  // Não inventa como acabou.
  expect(lidas[0]?.fim.motivo).toBe('não informado');
  expect(nomesEm(lidas)[0]).toBe('Eu');
  expect(lidas.map((p) => corDe(p, ' eu '))).toEqual(['black', 'white']);
  expect(corDe(lidas[0] as never, 'outra')).toBeNull();
  // O mesmo arquivo dá sempre os mesmos identificadores.
  expect(lerPgn(texto).map((p) => p.id)).toEqual(lidas.map((p) => p.id));
  expect(new Set(lidas.map((p) => p.id)).size).toBe(2);
  expect(lerPgn('isto não é um PGN')).toEqual([]);
});

test('ritmo', () => {
  expect(lerRitmo('300+3')).toEqual({ base: 300_000, acrescimo: 3000 });
  expect(lerRitmo('1/86400')).toBeNull();
  expect(lerRitmo('-')).toBeNull();
});
