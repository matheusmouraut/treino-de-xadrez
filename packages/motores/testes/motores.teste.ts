import { FEN_INICIAL, lancesLegais, Partida } from '@xadrez/core';
import { afterAll, expect, test } from 'vitest';
import { conectarStockfish, decidirLance } from '../src/index.ts';
import referencia from './maia-referencia.json' with { type: 'json' };
import { maiaNoNode, stockfishNoNode } from './nos.ts';

// Respostas do código original em PyTorch, em 40 posições com histórico, dos dois lados.
test('o Maia convertido responde como o original', async () => {
  const maia = await maiaNoNode();
  for (const caso of referencia) {
    const partida = Partida.deLances(caso.lances);
    const { lances, esperado } = await maia.prever(partida, caso.rating, caso.rating);
    const p = new Map(lances.map((l) => [l.uci, l.p]));
    for (const [uci, valor] of Object.entries(caso.provaveis)) {
      expect(Math.abs((p.get(uci) ?? 0) - valor), `${uci} em ${partida.fen}`).toBeLessThan(0.003);
    }
    const [, empate = 0, vitoria = 0] = caso.resultado;
    expect(esperado).toBeCloseTo(vitoria + empate / 2, 2);
  }
});

// O pacote só abre um motor por processo no Node.
const canal = stockfishNoNode();
const motor = conectarStockfish(canal);
afterAll(() => canal.encerrar());

test('o Stockfish limitado devolve lance legal e atende pedidos em fila', async () => {
  const stockfish = await motor;
  const lances = ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5'];
  const pedidos = [2400, 2800].map((elo) =>
    stockfish.escolher({ fenInicial: FEN_INICIAL, lances, elo, profundidade: 8 }),
  );
  const legais = lancesLegais(Partida.deLances(lances).posicao);
  for (const resposta of await Promise.all(pedidos)) {
    expect(legais).toContain(resposta.lance);
    expect(resposta.esperado).toBeGreaterThan(0.3);
    expect(resposta.esperado).toBeLessThan(0.8);
  }
});

test('posição difícil no nível mais alto não passa do teto de busca', async () => {
  const stockfish = await motor;
  // Sem o teto, esta levou 4,8 s na profundidade 14.
  const fenInicial = 'r1b1k2r/pppnq1pp/3p1n2/4pPN1/P1P3PP/5P2/P4K2/R1BQ1B1R w kq - 1 16';
  const inicio = performance.now();
  await stockfish.escolher({ fenInicial, lances: [], elo: 2952, profundidade: 40 });
  expect(performance.now() - inicio).toBeLessThan(3000);
});

test('a análise mostra cada profundidade e para na hora em que desistem dela', async () => {
  const stockfish = await motor;
  const parada = new AbortController();
  const vistas: number[] = [];
  const pedido = { fenInicial: FEN_INICIAL, lances: ['e2e4'], linhas: 3, profundidade: 60 };
  const inicio = performance.now();
  const linhas = await stockfish.analisar({
    ...pedido,
    tetoMs: 15_000,
    sinal: parada.signal,
    aoAchar: (achadas, profundidade) => {
      expect(achadas).toHaveLength(3);
      vistas.push(profundidade);
      if (profundidade >= 8) parada.abort();
    },
  });
  expect(performance.now() - inicio).toBeLessThan(5000);
  expect(linhas).toHaveLength(3);
  expect(vistas).toEqual([...vistas].sort((a, b) => a - b));
  expect(vistas.at(-1)).toBeGreaterThanOrEqual(8);
  // Quem já desistiu nem chega ao motor.
  expect(await stockfish.analisar({ ...pedido, tetoMs: 15_000, sinal: parada.signal })).toEqual([]);
});

test('Chess960: o motor e o Maia entendem o roque', async () => {
  // Rocar põe a torre em f1 e dá mate no rei de f8.
  const fenInicial = '4rkr1/4p1p1/8/8/8/8/P7/1R3K1R w KQ - 0 1';
  const stockfish = await motor;
  const pedido = { fenInicial, lances: [], linhas: 1, tetoMs: 2000, profundidade: 8 };
  const [linha] = await stockfish.analisar(pedido);
  expect(linha).toMatchObject({ nota: { mate: 1 }, lances: ['f1h1'] });
  const [so] = await stockfish.analisar({ ...pedido, soEstes: ['f1b1'] });
  expect(so?.lances[0]).toBe('f1b1');
  const escolha = { fenInicial, lances: [], elo: 2800, profundidade: 8 };
  expect((await stockfish.escolher(escolha)).lance).toBe('f1h1');
  // Depois de uma partida dessas, a comum volta ao roque de sempre.
  const comum = { ...pedido, fenInicial: '5k2/4p1p1/8/8/8/8/8/4K2R w K - 0 1' };
  const [volta] = await stockfish.analisar({ ...comum, soEstes: ['e1g1'] });
  expect(volta?.lances[0]).toBe('e1g1');

  const maia = await maiaNoNode();
  const partida = Partida.nova('1r3kr1/pppppppp/8/8/8/8/PPPPPPPP/1R3KR1 w KQkq - 0 1');
  const previsao = await maia.prever(partida, 1200, 1200);
  expect(previsao.lances.find((l) => l.uci === 'f1g1')?.p).toBe(0);
  expect(previsao.lances.reduce((s, l) => s + l.p, 0)).toBeCloseTo(1, 5);
  const vistos = new Set<string>();
  for (let i = 0; i < 40; i++) {
    const acaso = () => (i + 0.5) / 40;
    const motores = { maia: async () => maia, stockfish: async () => stockfish };
    const pedido = { partida, rating: 1200, personagem: null, motores, acaso };
    vistos.add((await decidirLance(pedido)).uci);
  }
  expect([...vistos].some((u) => u === 'f1g1' || u === 'f1b1')).toBe(true);
}, 60_000);
