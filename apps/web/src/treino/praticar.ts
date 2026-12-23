import { type LancesDosJogadores, lancesDosJogadores } from '@xadrez/content';
import { type Arvore, chaveDoExplorador, type Partida } from '@xadrez/core';

/** Resposta mais rara que isto não vale o treino. */
const RARO = 0.02;

export type LanceDoRival = {
  uci: string;
  /** De 0 a 1, entre os jogadores. Nulo quando veio das linhas, sem contagem. */
  parte: number | null;
};

export const respostasDo = (arvore: Arvore, fen: string): string[] => [
  ...(arvore.nos.get(chaveDoExplorador(fen))?.lances ?? []),
];

/**
 * O que o rival joga: um sorteio pela frequência dos jogadores. No primeiro lance dele, só o que
 * leva ao repertório: senão, quem estuda uma defesa contra e4 veria d4 em um terço das vezes.
 */
export function lanceDoRival(pedido: {
  arvore: Arvore;
  partida: Partida;
  base: LancesDosJogadores;
  faixa: number | null;
  acaso: () => number;
}): LanceDoRival | null {
  const { arvore, partida, base, faixa, acaso } = pedido;
  const daLinha = respostasDo(arvore, partida.fen);
  const comuns = lancesDosJogadores(base, partida.fen, faixa).filter((l) => l.parte >= RARO);
  const podem =
    partida.ucis.length < 2 && daLinha.length
      ? comuns.filter((l) => daLinha.includes(l.uci))
      : comuns;
  let onde = acaso() * podem.reduce((s, l) => s + l.vezes, 0);
  for (const l of podem) {
    onde -= l.vezes;
    if (onde < 0) return { uci: l.uci, parte: l.parte };
  }
  // A base acabou: segue o que as linhas da pessoa preveem.
  const uci = daLinha[Math.floor(acaso() * daLinha.length)];
  return uci ? { uci, parte: null } : null;
}
