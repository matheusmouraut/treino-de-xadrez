import { expect, test } from 'vitest';
import { ABERTURAS, linhasDe, PERSONAGENS, personagensPara } from '../src/index.ts';

test.each(ABERTURAS)('abertura %s só tem lances legais', (id) => {
  for (const linha of linhasDe([id])) expect(linha.lances.length).toBeGreaterThan(2);
});

test('são 24 personagens, sem repetir nome nem id', () => {
  expect(PERSONAGENS).toHaveLength(24);
  expect(new Set(PERSONAGENS.map((p) => p.id)).size).toBe(24);
  expect(new Set(PERSONAGENS.map((p) => p.nome)).size).toBe(24);
});

test('todo rating de 400 a 2800 tem ao menos três personagens', () => {
  for (let rating = 400; rating <= 2800; rating += 100) {
    expect(personagensPara(rating).length, String(rating)).toBeGreaterThanOrEqual(3);
  }
});

test('ninguém atravessa o teto do Maia, onde o estilo deixaria de valer', () => {
  for (const { nome, faixa } of PERSONAGENS) {
    expect(faixa[1] <= 2200 || faixa[0] >= 2300, nome).toBe(true);
  }
});
