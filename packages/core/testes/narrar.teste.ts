import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { explicarMate, lerExercicio, narrar, Partida } from '../src/index.ts';

test('mate da torre na última fileira: diz quem dá xeque e o que tira cada casa', () => {
  const p = Partida.nova('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1').jogar('d1d8');
  const { texto, marcas } = explicarMate(p.posicao);
  expect(texto).toBe(
    'A torre de d8 dá xeque. As próprias peças ocupam f7, g7 e h7. A torre de d8 cobre f8 e h8. Não dá para tomar nem bloquear: xeque-mate.',
  );
  expect(marcas.filter((m) => m.tom === 'coberta').map((m) => m.casa)).toEqual(['f8', 'h8']);
});

test('narra 1.200 exercícios reais sem frase vazia, e mate sempre explicado', () => {
  const pasta = new URL('../../content/exercicios/', import.meta.url);
  for (const arquivo of readdirSync(pasta)) {
    for (const linha of readFileSync(new URL(arquivo, pasta), 'utf8').split('\n').slice(0, 50)) {
      const e = lerExercicio(linha);
      if (!e) continue;
      const quadros = narrar({ ...e, abertura: 'Posição.' });
      expect(quadros).toHaveLength(e.lances.length + 1);
      for (const q of quadros) expect(q.texto, `${e.id} ${q.san}`).not.toBe('');
      if (e.temas.some((t) => t.startsWith('mate-em')))
        expect(quadros.at(-1)?.texto, e.id).toContain('xeque-mate.');
    }
  }
}, 60_000);
