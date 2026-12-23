import { PARTIDAS } from '@xadrez/content';
import { chance, comentarioValido, Partida } from '@xadrez/core';
import { conectarStockfish, type Stockfish } from '@xadrez/motores';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { stockfishNoNode } from '../../../packages/motores/testes/nos.ts';
import { dePartida } from '../src/licao/montar.ts';

const canal = stockfishNoNode();
let motor: Stockfish;
beforeAll(async () => {
  motor = await conectarStockfish(canal);
});
afterAll(() => canal.encerrar());

const pecas = (texto: string) =>
  (texto.match(/(?:peão|cavalo|bispo|torre|dama|rei) de [a-h][1-8]/g) ?? []).join(' ');
const jogar = (lances: string) =>
  lances.split(' ').reduce((p, san) => p.jogarSan(san), Partida.nova());

test.each(PARTIDAS)('$id: partes completas, e só cita peça que está no tabuleiro', (jogo) => {
  const inteira = jogar(jogo.lances);
  const licao = dePartida(jogo.id);
  expect(licao?.exemplos).toHaveLength(jogo.momentos.length + 1);
  // Cada lance aparece uma vez: em um quadro ou como resposta.
  const mostrados = licao?.exemplos.flatMap((e) => [
    ...e.quadros.flatMap((q) => q.uci ?? []),
    ...(e.pergunta?.aceita ?? []),
  ]);
  expect(mostrados).toEqual(inteira.ucis);
  for (const q of licao?.exemplos.flatMap((e) => e.quadros) ?? []) expect(q.texto).toBeTruthy();
  expect(JSON.stringify(licao)).not.toMatch(/[—–]/);
  for (const [i, nota] of Object.entries(jogo.notas)) {
    const posicoes = [inteira.ate(Number(i)).posicao, inteira.ate(Number(i) + 1).posicao];
    expect(
      jogo.momentos.some((m) => m.em === Number(i)),
      `nota ${i} nunca aparece`,
    ).toBe(false);
    expect(comentarioValido(pecas(nota), posicoes, []), `${i}: ${nota}`).toBe(true);
  }
  for (const { em, texto, dica, certo } of jogo.momentos) {
    expect(inteira.ate(em).vez).toBe(jogo.cor);
    const antes = inteira.ate(em).posicao;
    expect(comentarioValido(pecas(`${texto} ${dica}`), [antes], []), `${texto} ${dica}`).toBe(true);
    expect(comentarioValido(pecas(certo), [antes, inteira.ate(em + 1).posicao], []), certo).toBe(
      true,
    );
  }
});

test.each(PARTIDAS)(
  '$id: em cada pergunta, o lance da partida é o melhor com folga',
  async (jogo) => {
    const inteira = jogar(jogo.lances);
    for (const { em } of jogo.momentos) {
      const linhas = await motor.analisar({
        fenInicial: inteira.fenInicial,
        lances: inteira.ucis.slice(0, em),
        linhas: 2,
        tetoMs: 6000,
        nos: 200_000,
        profundidade: 22,
      });
      expect(linhas[0]?.lances[0]).toBe(inteira.ucis[em]);
      const [a, b] = linhas.map((l) => chance(l.nota));
      expect((a ?? 0) - (b ?? 0), `${jogo.id} ${em}`).toBeGreaterThan(4);
    }
  },
  60_000,
);
