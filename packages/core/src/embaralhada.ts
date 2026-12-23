import { castlingSide, normalizeMove } from 'chessops/chess';
import { isNormal } from 'chessops/types';
import { makeUci, parseUci } from 'chessops/util';
import { Partida, roqueComum } from './partida.ts';
import { posicaoDeFen } from './regras.ts';

/**
 * Uma das 960 posições do Chess960: fileira de trás sorteada, igual para os dois lados, com bispos
 * em casas de cores diferentes e o rei entre as torres.
 */
export function fileiraSorteada(acaso: () => number = Math.random): string {
  const livres = [0, 1, 2, 3, 4, 5, 6, 7];
  const casas: string[] = [];
  const tirar = (peca: string, serve: (c: number) => boolean = () => true) => {
    const podem = livres.filter(serve);
    const c = podem[Math.floor(acaso() * podem.length)] as number;
    livres.splice(livres.indexOf(c), 1);
    casas[c] = peca;
  };
  tirar('b', (c) => c % 2 === 0);
  tirar('b', (c) => c % 2 === 1);
  for (const peca of 'qnn') tirar(peca);
  // Sobram três casas, em ordem: torre, rei, torre.
  livres.forEach((c, i) => (casas[c] = i === 1 ? 'k' : 'r'));
  const fileira = casas.join('');
  return `${fileira}/pppppppp/8/8/8/8/PPPPPPPP/${fileira.toUpperCase()} w KQkq - 0 1`;
}

/** Tem roque que só o Chess960 conhece: rei fora da coluna "e" ou torre fora do canto. */
export function pedeChess960(fen: string): boolean {
  const { castles, board } = posicaoDeFen(fen);
  return (['white', 'black'] as const).some((cor) => {
    const rei = board.kingOf(cor);
    return (['a', 'h'] as const).some((lado) => {
      const torre = castles.rook[cor][lado];
      return torre !== undefined && rei !== undefined && !roqueComum(rei, torre);
    });
  });
}

/** Os lances como o motor escreve no modo Chess960: todo roque é rei toma torre. */
export function lancesEm960(partida: Partida, ucis: readonly string[]): string[] {
  let atual = partida;
  return ucis.map((uci) => {
    const lido = parseUci(uci);
    const lance = lido && normalizeMove(atual.posicao, lido);
    atual = atual.jogar(uci);
    return lance ? makeUci(lance) : uci;
  });
}

/** O caminho de volta: os lances do motor como o app escreve. */
export const lancesDe960 = (partida: Partida, ucis: readonly string[]): string[] =>
  ucis.reduce((p, uci) => p.jogar(uci), partida).ucis.slice(partida.ucis.length);

/** Os roques legais que só existem no Chess960. */
export function roquesDe960(partida: Partida): string[] {
  const { posicao } = partida;
  const rei = posicao.board.kingOf(posicao.turn);
  if (rei === undefined) return [];
  return [...posicao.dests(rei)].flatMap((para) => {
    const lance = { from: rei, to: para };
    return isNormal(lance) && castlingSide(posicao, lance) && !roqueComum(rei, para)
      ? [makeUci(lance)]
      : [];
  });
}
