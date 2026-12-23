import { chance, comentarioValido, Partida, paraPortugues } from '@xadrez/core';
import { conectarStockfish, type Stockfish } from '@xadrez/motores';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { stockfishNoNode } from '../../../packages/motores/testes/nos.ts';
import { ASSUNTOS, type AulaDeTeoria, GRUPOS_DE_TEORIA, TEORIA } from '@xadrez/content';

const canal = stockfishNoNode();
let motor: Stockfish;
beforeAll(async () => {
  motor = await conectarStockfish(canal);
});
afterAll(() => canal.encerrar());

/** Cada passo com a posição em que é lido. */
function percorrer({ passos, pergunta }: AulaDeTeoria) {
  let p = Partida.nova(passos[0]?.fen);
  const paradas = passos.map((passo) => {
    if (passo.fen) p = Partida.nova(passo.fen);
    if (passo.lance) p = p.jogarSan(passo.lance);
    return { ...passo, partida: p };
  });
  return { paradas, daPergunta: pergunta.fen ? Partida.nova(pergunta.fen) : p };
}

test('ids únicos, grupos com aula e textos sem travessão', () => {
  expect(new Set(TEORIA.map((a) => a.id)).size).toBe(TEORIA.length);
  for (const g of GRUPOS_DE_TEORIA) expect(TEORIA.some((a) => a.grupo === g)).toBe(true);
  for (const id of ASSUNTOS) expect(TEORIA.some((a) => a.id === id)).toBe(true);
  expect(JSON.stringify(TEORIA)).not.toMatch(/[—–]/);
});

test.each(TEORIA)('$id: lances legais e nada citado que não esteja no tabuleiro', (aula) => {
  const { paradas, daPergunta } = percorrer(aula);
  for (const { partida, texto, alcance, setas } of paradas) {
    // Casa solta no texto é referência a casa, não lance. Só peça em casa é conferida.
    const so = (
      texto.match(/(?:peão|cavalo|bispo|torre|dama|rei) (?:de|em) [a-h][1-8]/g) ?? []
    ).join(' ');
    expect(comentarioValido(so, [partida.posicao], []), texto).toBe(true);
    for (const casa of [alcance, ...(setas?.split(' ').map((s) => s.slice(0, 2)) ?? [])]) {
      if (casa) expect(partida.fen && peca(partida, casa), `${casa}: ${texto}`).toBeTruthy();
    }
  }
  const { pergunta } = aula;
  expect(daPergunta.vez).toBe(pergunta.fen ? daPergunta.vez : aula.cor);
  const depois = pergunta.aceita.map((san) => daPergunta.jogarSan(san));
  for (const [texto, posicoes] of [
    [pergunta.texto, [daPergunta]],
    [pergunta.dica, [daPergunta]],
    [pergunta.certo, [daPergunta, ...depois]],
  ] as const) {
    const so = (
      texto.match(/(?:peão|cavalo|bispo|torre|dama|rei) (?:de|em) [a-h][1-8]/g) ?? []
    ).join(' ');
    expect(
      comentarioValido(
        so,
        posicoes.map((p) => p.posicao),
        [],
      ),
      texto,
    ).toBe(true);
  }
  // A dica orienta, e não escreve o lance.
  for (const san of pergunta.aceita) expect(pergunta.dica).not.toContain(paraPortugues(san));
});

const peca = (p: Partida, casa: string) =>
  p.posicao.board.get('abcdefgh'.indexOf(casa.charAt(0)) + (Number(casa.charAt(1)) - 1) * 8);

test.each(TEORIA)(
  '$id: o Stockfish confirma as respostas aceitas',
  async ({ ...aula }) => {
    const { daPergunta } = percorrer(aula);
    const medir = async (soEstes?: string[]) => {
      const [linha] = await motor.analisar({
        fenInicial: daPergunta.fenInicial,
        lances: daPergunta.ucis,
        linhas: 1,
        tetoMs: 6000,
        nos: 200_000,
        profundidade: 22,
        ...(soEstes && { soEstes }),
      });
      if (!linha) throw new Error('Sem avaliação');
      return chance(linha.nota);
    };
    const melhor = await medir();
    for (const san of aula.pergunta.aceita) {
      const uci = daPergunta.jogarSan(san).ucis.at(-1) as string;
      expect(melhor - (await medir([uci])), san).toBeLessThanOrEqual(5);
    }
  },
  60_000,
);
