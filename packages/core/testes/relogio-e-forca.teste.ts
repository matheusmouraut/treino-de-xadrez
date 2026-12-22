import { expect, test } from 'vitest';
import {
  atualizarForca,
  categoria,
  criarRelogio,
  iniciar,
  parar,
  passarVez,
  restante,
  semTempo,
} from '../src/index.ts';

test('relógio desconta de quem pensa e soma o acréscimo', () => {
  let relogio = iniciar(criarRelogio({ base: 60_000, acrescimo: 2000 }), 'white', 1000);
  relogio = passarVez(relogio, 11_000);
  expect(relogio.restante).toEqual({ white: 52_000, black: 60_000 });
  expect(restante(relogio, 'black', 16_000)).toBe(55_000);
  expect(restante(relogio, 'white', 16_000)).toBe(52_000);
  expect(semTempo(relogio, 70_999)).toBeNull();
  expect(semTempo(relogio, 71_000)).toBe('black');
  expect(restante(parar(relogio, 16_000), 'black', 99_000)).toBe(55_000);
});

test.each([
  [60, 0, 'bala'],
  [180, 2, 'blitz'],
  [600, 0, 'rápida'],
  [1800, 0, 'clássica'],
])('%i+%i é %s', (base, acrescimo, nome) => {
  expect(categoria({ base: base * 1000, acrescimo: acrescimo * 1000 })).toBe(nome);
});

test('Glicko-2 reproduz o exemplo do artigo', () => {
  const nova = atualizarForca({ rating: 1500, desvio: 200, volatilidade: 0.06, partidas: 0 }, [
    { rating: 1400, desvio: 30, pontos: 1 },
    { rating: 1550, desvio: 100, pontos: 0 },
    { rating: 1700, desvio: 300, pontos: 0 },
  ]);
  expect(nova.rating).toBeCloseTo(1464.06, 1);
  expect(nova.desvio).toBeCloseTo(151.52, 1);
  expect(nova.volatilidade).toBeCloseTo(0.05999, 4);
});
