import { expect, test } from 'vitest';
import { Partida } from '@xadrez/core';
import {
  ABERTURAS,
  linhasDe,
  PERSONAGENS,
  personagensPara,
  reconhecerAbertura,
} from '../src/index.ts';
import livro from '../src/nomes-de-aberturas.json' with { type: 'json' };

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

test('reconhece a abertura e o momento em que saiu da teoria', () => {
  const partida = Partida.deLances('e2e4 c7c5 g1f3 d7d6 a2a4 h7h5'.split(' '));
  const achada = reconhecerAbertura(partida, livro);
  expect(achada.nome).toBe('Defesa Siciliana');
  expect(achada.naTeoria).toBeGreaterThanOrEqual(4);
  expect(achada.naTeoria).toBeLessThan(6);
  expect(reconhecerAbertura(Partida.nova(), livro)).toEqual({ nome: null, eco: null, naTeoria: 0 });
});
