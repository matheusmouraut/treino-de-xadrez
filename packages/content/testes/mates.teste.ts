import { readFileSync } from 'node:fs';
import { lerExercicio, lerUci, Partida, posicaoDeFen } from '@xadrez/core';
import { expect, test } from 'vitest';
import { PADROES_DE_MATE } from '../src/mates.ts';

const ler = (nome: string) =>
  readFileSync(new URL(`../${nome}`, import.meta.url), 'utf8')
    .trim()
    .split('\n')
    .map((l) => l.split('\t'));

test('cada padrão tem dez mates, e todos terminam em mate', () => {
  const contas = new Map<string, number>();
  for (const [padrao = '', ...resto] of ler('mates.tsv')) {
    const e = lerExercicio(resto.join('\t'));
    if (!e) throw new Error(padrao);
    const posicao = posicaoDeFen(e.fen);
    for (const uci of e.lances) posicao.play(lerUci(posicao, uci));
    expect(posicao.isCheckmate(), e.id).toBe(true);
    contas.set(padrao, (contas.get(padrao) ?? 0) + 1);
  }
  expect([...contas]).toEqual(PADROES_DE_MATE.map((p) => [p.id, 10]));
});

test('posições calmas: lances legais, e o melhor não é o que perdeu', () => {
  const linhas = ler('calmas.tsv');
  expect(linhas.length).toBeGreaterThan(200);
  for (const [, fen = '', melhor = '', , erro = '', golpe = ''] of linhas) {
    expect(melhor).not.toBe(erro);
    const partida = Partida.nova(fen);
    partida.jogar(melhor);
    partida.jogar(erro).jogar(golpe);
  }
});
