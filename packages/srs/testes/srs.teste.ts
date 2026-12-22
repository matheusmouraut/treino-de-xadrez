import { expect, test } from 'vitest';
import { decorado, memoriaNova, rever } from '../src/index.ts';

const DIA = 86_400_000;
const INICIO = Date.UTC(2026, 0, 5);
const certa = { acertou: true, dicas: 0, ms: 9000, lances: 1 };

test('acertos seguidos afastam a próxima revisão', () => {
  let m = memoriaNova(INICIO);
  const espacos: number[] = [];
  for (let i = 0; i < 5; i++) {
    const agora = m.vence;
    m = rever(m, certa, agora);
    espacos.push((m.vence - agora) / DIA);
  }
  for (let i = 1; i < espacos.length; i++) expect(espacos[i]).toBeGreaterThan(espacos[i - 1] ?? 0);
  expect(decorado(m)).toBe(true);
});

test('erro volta no mesmo dia, dica volta antes de acerto limpo', () => {
  let m = memoriaNova(INICIO);
  for (let i = 0; i < 4; i++) m = rever(m, certa, m.vence);
  const agora = m.vence;
  const depois = (r: object) => rever(m, { ...certa, ...r }, agora).vence - agora;
  expect(depois({ acertou: false })).toBeLessThan(DIA);
  expect(depois({ dicas: 1 })).toBeLessThan(depois({}));
  expect(depois({ ms: 2000 })).toBeGreaterThan(depois({}));
});

test('vai e volta do banco sem perder nada', () => {
  const m = rever(memoriaNova(INICIO), certa, INICIO);
  expect(rever(JSON.parse(JSON.stringify(m)), certa, m.vence)).toEqual(rever(m, certa, m.vence));
});
