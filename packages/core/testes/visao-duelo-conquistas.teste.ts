import { expect, test } from 'vitest';
import {
  CASAS,
  chanceDeAcertar,
  corDaCasa,
  distanciaDoCavalo,
  type EventoGravado,
  lerConquistas,
  placarDoRival,
  saltosDoCavalo,
  sequencia,
  simularRival,
} from '../src/index.ts';

test('cores das casas: 32 de cada, com as conhecidas certas', () => {
  expect(CASAS.filter((c) => corDaCasa(c) === 'clara')).toHaveLength(32);
  expect(['a1', 'h8', 'd4', 'e5'].map(corDaCasa)).toEqual(Array(4).fill('escura'));
  expect(['h1', 'a8', 'e4', 'd5'].map(corDaCasa)).toEqual(Array(4).fill('clara'));
});

test('cavalo: saltos na borda e no centro, e distâncias conhecidas', () => {
  expect(saltosDoCavalo('a1').sort()).toEqual(['b3', 'c2']);
  expect(saltosDoCavalo('d4')).toHaveLength(8);
  expect(distanciaDoCavalo('a1', 'a1')).toBe(0);
  expect(distanciaDoCavalo('a1', 'b2')).toBe(4);
  expect(distanciaDoCavalo('a1', 'h8')).toBe(6);
  for (const a of CASAS) for (const b of CASAS) expect(distanciaDoCavalo(a, b)).toBeLessThan(7);
});

test('duelo: rival mais forte acerta mais, e para no terceiro erro', () => {
  expect(chanceDeAcertar(1500, 1500)).toBe(0.5);
  expect(chanceDeAcertar(1900, 1500)).toBeGreaterThan(0.9);
  const passos = simularRival(1500, Array(10).fill(1500), () => 0.9);
  expect(passos.every((p) => !p.acertou)).toBe(true);
  expect(placarDoRival(passos, 1e9)).toEqual({ certos: 0, erros: 3 });
  expect(placarDoRival(passos, 0)).toEqual({ certos: 0, erros: 0 });
  expect(
    placarDoRival(
      simularRival(1500, [1500, 1500], () => 0),
      1e9,
    ).certos,
  ).toBe(2);
});

const em = (d: number): EventoGravado => ({
  tipo: 'aula-feita',
  aula: `a${d}`,
  acertou: true,
  id: `e${d}`,
  versao: 1,
  quando: new Date(2026, 1, d, 23, 30).getTime(),
});

test('sequência de dias: conta ontem como viva e zera depois', () => {
  const eventos = [em(1), em(2), em(3), em(6), em(7)];
  const agora = (d: number) => new Date(2026, 1, d, 0, 10).getTime();
  expect(sequencia(eventos, agora(8))).toEqual({ atual: 2, melhor: 3, dias: 5 });
  expect(sequencia(eventos, agora(9)).atual).toBe(0);
  expect(sequencia([], agora(9))).toEqual({ atual: 0, melhor: 0, dias: 0 });
});

test('conquistas: progresso nunca passa do alvo, e ids não repetem', () => {
  const lista = lerConquistas(
    { eventos: [1, 2, 3, 4, 5, 6].map(em), decorados: 80, linhasEstudadas: 2, geniais: 0 },
    em(6).quando,
  );
  expect(new Set(lista.map((c) => c.id)).size).toBe(lista.length);
  for (const c of lista) expect(c.atual).toBeLessThanOrEqual(c.alvo);
  const de = (id: string) => lista.find((c) => c.id === id)?.atual;
  expect([de('dias-3'), de('dias-7'), de('aulas-5'), de('decorados-50'), de('genial')]).toEqual([
    3, 6, 5, 50, 0,
  ]);
});
