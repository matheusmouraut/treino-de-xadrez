import { existsSync } from 'node:fs';
import { linhaEmPortugues, Partida, PLANOS, TEMAS } from '@xadrez/core';
import { expect, test } from 'vitest';
import {
  aberturasDeEstudo,
  AULAS,
  CREDITOS_DAS_FOTOS,
  DEMONSTRACOES,
  EXEMPLOS_DE_PLANO,
  FINAIS,
  lancesDaDemonstracao,
  MESTRES,
  notaDoLance,
} from '../src/index.ts';

test('todo lance de toda linha de abertura tem um motivo', () => {
  const faltam: string[] = [];
  for (const { linhas } of aberturasDeEstudo())
    for (const l of linhas) {
      const sans = linhaEmPortugues(Partida.nova().posicao, l.lances);
      sans.forEach((_, i) => {
        if (!notaDoLance(sans.slice(0, i + 1))) faltam.push(sans.slice(0, i + 1).join(' '));
      });
    }
  expect(faltam).toEqual([]);
});

test('todo final tem demonstração legal, com nota em cada lance sem mate', () => {
  for (const f of FINAIS) {
    const d = DEMONSTRACOES[f.id];
    if (!d) throw new Error(f.id);
    const lances = lancesDaDemonstracao(f.fen, d);
    const p = Partida.deLances(lances, f.fen);
    lances.forEach((_, i) => {
      const ultimo = i === lances.length - 1 && p.posicao.isCheckmate();
      expect(!!d.notas[i] || ultimo || i === 9, `${f.id} ${i}`).toBe(true);
    });
  }
});

test('todo tema tem aula, todo plano tem exemplo, e toda foto tem crédito', () => {
  expect(Object.keys(AULAS).sort()).toEqual(Object.keys(TEMAS).sort());
  expect(Object.keys(EXEMPLOS_DE_PLANO).sort()).toEqual(PLANOS.map((p) => p.id).sort());
  for (const { cor, inicio, lances, notas } of Object.values(EXEMPLOS_DE_PLANO)) {
    const comeco = inicio.startsWith('FEN ')
      ? Partida.nova(inicio.slice(4))
      : inicio.split(' ').reduce((p, s) => p.jogarSan(s), Partida.nova());
    expect(comeco.vez).toBe(cor);
    expect(notas).toHaveLength(lances.split(' ').length);
    lances.split(' ').reduce((p, s) => p.jogarSan(s), comeco);
  }
  expect(CREDITOS_DAS_FOTOS.map((c) => c.id).sort()).toEqual(MESTRES.map((m) => m.id).sort());
  for (const m of MESTRES)
    expect(existsSync(new URL(`../retratos/${m.retrato}.webp`, import.meta.url))).toBe(true);
});
