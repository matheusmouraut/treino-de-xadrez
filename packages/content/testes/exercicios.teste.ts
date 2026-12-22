import { readdirSync, readFileSync } from 'node:fs';
import { lerExercicio, lerUci, posicaoDeFen, TEMAS } from '@xadrez/core';
import { expect, test } from 'vitest';

const pasta = new URL('../exercicios/', import.meta.url);

test('50 mil exercícios legais, sem repetir, na faixa certa e com tema conhecido', () => {
  const erros: string[] = [];
  const vistos = new Set<string>();
  for (const arquivo of readdirSync(pasta)) {
    const faixa = Number.parseInt(arquivo);
    for (const linha of readFileSync(new URL(arquivo, pasta), 'utf8').trimEnd().split('\n')) {
      const e = lerExercicio(linha);
      if (!e || vistos.has(e.id)) {
        erros.push(linha);
        continue;
      }
      vistos.add(e.id);
      const posicao = posicaoDeFen(e.fen);
      try {
        for (const uci of e.lances) posicao.play(lerUci(posicao, uci));
      } catch {
        erros.push(`${e.id}: lance ilegal`);
      }
      // A pessoa sempre fecha a sequência.
      if (posicao.turn === e.cor) erros.push(`${e.id}: termina no lance do adversário`);
      if (Math.floor((e.rating ?? 0) / 100) * 100 !== faixa) erros.push(`${e.id}: faixa`);
      if (!e.temas.length || e.temas.some((t) => !(t in TEMAS))) erros.push(`${e.id}: tema`);
    }
  }
  expect(vistos.size).toBe(50_000);
  expect(erros.slice(0, 10)).toEqual([]);
}, 120_000);
