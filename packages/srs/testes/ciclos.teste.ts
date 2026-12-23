import { expect, test } from 'vitest';
import {
  anotar,
  balancoDa,
  estadoDoCiclo,
  metaDepoisDe,
  tempoDa,
  type Volta,
  VOLTAS,
} from '../src/index.ts';

const volta = (certos: number, erros: number, ms: number): Volta => ({
  feitos: Array.from({ length: certos + erros }, (_, i) => ({ certo: i < certos, ms })),
  quando: 0,
});

test('anotar enche a volta, abre a seguinte e para na última', () => {
  let voltas: Volta[] = [];
  for (let i = 0; i < 3; i++) voltas = anotar(voltas, 2, { certo: true, ms: 1000 }, i);
  expect(estadoDoCiclo(voltas, 2)).toMatchObject({ numero: 2, proxima: 1 });
  expect(voltas.map((v) => v.quando)).toEqual([1, 2]);
  for (let i = 0; i < 50; i++) voltas = anotar(voltas, 2, { certo: true, ms: 1000 }, i);
  expect(voltas).toHaveLength(VOLTAS);
  expect(estadoDoCiclo(voltas, 2)).toMatchObject({ numero: null, aberta: null });
});

test('aparelho esquecido aberto conta no máximo cinco minutos', () => {
  const [v] = anotar([], 2, { certo: true, ms: 9_000_000 }, 0);
  expect(v && tempoDa(v)).toBe(300_000);
});

test('a meta aperta 30%, mas nunca abaixo de quatro segundos por lance', () => {
  expect(metaDepoisDe(volta(10, 0, 20_000), 10)).toBe(140_000);
  expect(metaDepoisDe(volta(10, 0, 5000), 10)).toBe(40_000);
});

test('só cumpre a meta quem acelera sem perder acertos', () => {
  const antes = volta(8, 2, 20_000);
  expect(balancoDa(antes, undefined, 10)).toBe('referencia');
  expect(balancoDa(volta(8, 2, 14_000), antes, 10)).toBe('cumprida');
  expect(balancoDa(volta(7, 3, 9000), antes, 10)).toBe('apressada');
  expect(balancoDa(volta(10, 0, 15_000), antes, 10)).toBe('lenta');
});
