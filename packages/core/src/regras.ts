import { Chess } from 'chessops/chess';
import { INITIAL_FEN, parseFen } from 'chessops/fen';
import { perft } from 'chessops/debug';

export const FEN_INICIAL = INITIAL_FEN;

export class FenInvalido extends Error {
  override name = 'FenInvalido';
}

export function posicaoDeFen(fen: string): Chess {
  return parseFen(fen)
    .chain((montagem) => Chess.fromSetup(montagem))
    .unwrap(
      (posicao) => posicao,
      (erro) => {
        throw new FenInvalido(`FEN inválido: "${fen}" (${erro.message})`);
      },
    );
}

/** Perft: quantas sequências de lances legais existem até a profundidade dada. */
export function contarPosicoes(fen: string, profundidade: number): number {
  return perft(posicaoDeFen(fen), profundidade);
}
