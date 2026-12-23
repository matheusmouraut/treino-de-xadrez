import { conflitam, montarArvore } from '@xadrez/core';
import { expect, test } from 'vitest';
import { aberturasDeEstudo } from '../src/estudo.ts';

test('cada abertura tem uma só resposta por posição, fora a exceção conhecida', () => {
  const duplas = aberturasDeEstudo().flatMap((a) => {
    const vez = a.cor === 'white' ? 'w' : 'b';
    return [...montarArvore(a.cor, [a]).nos].flatMap(([c, no]) =>
      c.split(' ')[1] === vez && no.lances.size > 1
        ? [`${a.id}: ${[...no.lances].join(', ')}`]
        : [],
    );
  });
  // O Recusado ensina as duas de propósito: a clássica e a das trocas.
  expect(duplas).toEqual(['gambito-da-dama: c1g5, c4d5']);
});

test('dá para montar os dois lados inteiros sem conflito', () => {
  const de = (...ids: string[]) => aberturasDeEstudo().filter((a) => ids.includes(a.id));
  for (const grupo of [
    de('italiana', 'contra-siciliana', 'contra-francesa', 'contra-caro'),
    de('caro-kann', 'recusado'),
  ]) {
    expect(grupo.some((a) => grupo.some((b) => conflitam(a, b)))).toBe(false);
  }
});
