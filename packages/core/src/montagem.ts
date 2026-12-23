import { Chess, IllegalSetup } from 'chessops/chess';
import { makeBoardFen, makeFen, parseBoardFen, parseFen } from 'chessops/fen';
import type { Color, Role, SquareName } from 'chessops/types';
import { parseSquare } from 'chessops/util';

export type PecaMontada = { cor: Color; peca: Role };
export type Roque = 'K' | 'Q' | 'k' | 'q';
/** Tabuleiro em montagem. Pode estar em qualquer estado, até sem reis. */
export type Montagem = { pecas: string; vez: Color; roques: readonly Roque[] };

const ler = (pecas: string) => parseBoardFen(pecas).unwrap();

export const TABULEIRO_VAZIO = '8/8/8/8/8/8/8/8';

/** Põe uma peça na casa, no lugar da que estiver lá. Sem peça, esvazia. */
export function porNaCasa(pecas: string, casa: SquareName, nova: PecaMontada | null): string {
  const mesa = ler(pecas);
  const onde = parseSquare(casa);
  if (nova) mesa.set(onde, { color: nova.cor, role: nova.peca });
  else mesa.take(onde);
  return makeBoardFen(mesa);
}

export function pecaNaCasa(pecas: string, casa: SquareName): PecaMontada | null {
  const achada = ler(pecas).get(parseSquare(casa));
  return achada ? { cor: achada.color, peca: achada.role } : null;
}

const ROQUES: Record<Roque, [rei: SquareName, torre: SquareName, cor: Color]> = {
  K: ['e1', 'h1', 'white'],
  Q: ['e1', 'a1', 'white'],
  k: ['e8', 'h8', 'black'],
  q: ['e8', 'a8', 'black'],
};
/** Roques que as peças permitem: rei e torre nas casas de origem. */
export const roquesPossiveis = (pecas: string): Roque[] =>
  (Object.keys(ROQUES) as Roque[]).filter((r) => {
    const [rei, torre, cor] = ROQUES[r];
    const [a, b] = [pecaNaCasa(pecas, rei), pecaNaCasa(pecas, torre)];
    return a?.peca === 'king' && a.cor === cor && b?.peca === 'rook' && b.cor === cor;
  });

const ERROS: Record<string, string> = {
  [IllegalSetup.Empty]: 'O tabuleiro está vazio.',
  [IllegalSetup.Kings]: 'Precisa haver um rei de cada cor.',
  [IllegalSetup.PawnsOnBackrank]: 'Peão não fica na primeira nem na última fileira.',
  [IllegalSetup.OppositeCheck]: 'Quem não tem a vez está em xeque. Troque a vez ou mude as peças.',
};

/** A FEN da posição montada, ou o que falta para ela ser possível. */
export function fecharMontagem({
  pecas,
  vez,
  roques,
}: Montagem): { fen: string } | { erro: string } {
  const valem = roquesPossiveis(pecas).filter((r) => roques.includes(r));
  const fen = `${pecas} ${vez === 'white' ? 'w' : 'b'} ${valem.join('') || '-'} - 0 1`;
  return parseFen(fen)
    .chain((montagem) => Chess.fromSetup(montagem))
    .unwrap<{ fen: string } | { erro: string }>(
      (posicao) => ({ fen: makeFen(posicao.toSetup()) }),
      ({ message }) => ({ erro: ERROS[message] ?? 'Esta posição não pode acontecer.' }),
    );
}

/** Desmonta uma FEN para editar. */
export function abrirMontagem(fen: string): Montagem {
  const [pecas = TABULEIRO_VAZIO, vez, roques = ''] = fen.split(' ');
  const serve = parseBoardFen(pecas).isOk;
  return {
    pecas: serve ? pecas : TABULEIRO_VAZIO,
    vez: vez === 'b' ? 'black' : 'white',
    roques: (Object.keys(ROQUES) as Roque[]).filter((r) => roques.includes(r)),
  };
}
