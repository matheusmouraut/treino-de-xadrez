import type { Chess } from 'chessops/chess';
import { SquareSet } from 'chessops/squareSet';
import type { Color, Role, SquareName } from 'chessops/types';
import { makeSquare, opposite, parseSquare, squareFile, squareRank } from 'chessops/util';
import { faseDe, type Fase } from './bot.ts';
import { saldo } from './fatos.ts';

/** O que a posição tem de estável: peões, reis e peças. É daqui que saem os planos. */
export type Estrutura = {
  fase: Fase;
  /** Cavalos e bispos ainda na casa inicial. */
  porDesenvolver: SquareName[];
  podeRocar: boolean;
  reiNoCentro: boolean;
  isolados: SquareName[];
  passados: SquareName[];
  dobrados: SquareName[];
  /** Colunas sem peão nenhum, de 0 (a) a 7 (h). */
  abertas: number[];
  /** Colunas sem peão desta cor, mas com peão do adversário. */
  semiabertas: number[];
  carlsbad: 'maioria-central' | 'minoria' | null;
  /** Peão da dama isolado, próprio. */
  peaoIsoladoD: SquareName | null;
  saldo: number;
};

export const casasIniciais = (cor: Color) => INICIAIS[cor];
const INICIAIS: Record<Color, [SquareName, Role][]> = {
  white: [
    ['b1', 'knight'],
    ['g1', 'knight'],
    ['c1', 'bishop'],
    ['f1', 'bishop'],
  ],
  black: [
    ['b8', 'knight'],
    ['g8', 'knight'],
    ['c8', 'bishop'],
    ['f8', 'bishop'],
  ],
};

export const peoes = (posicao: Chess, cor: Color) => posicao.board.pieces(cor, 'pawn');
const naColuna = (conjunto: SquareSet, coluna: number) =>
  coluna < 0 || coluna > 7 ? SquareSet.empty() : conjunto.intersect(SquareSet.fromFile(coluna));
/** Fileira contada a partir do próprio lado, de 1 a 8. */
export const fileiraDe = (casa: number, cor: Color) =>
  cor === 'white' ? squareRank(casa) + 1 : 8 - squareRank(casa);

/** A casa escrita do ponto de vista das brancas, vista por `cor`: c6 das pretas é c3. */
export const espelhar = (casa: SquareName, cor: Color): SquareName =>
  cor === 'white' ? casa : (`${casa[0]}${9 - Number(casa[1])}` as SquareName);

export function ehPassado(posicao: Chess, casa: number, cor: Color): boolean {
  const rivais = peoes(posicao, opposite(cor));
  const coluna = squareFile(casa);
  return [-1, 0, 1].every((d) =>
    [...naColuna(rivais, coluna + d)].every((r) => fileiraDe(r, cor) <= fileiraDe(casa, cor)),
  );
}

const tem = (posicao: Chess, cor: Color, peca: Role, casa: SquareName) => {
  const p = posicao.board.get(parseSquare(espelhar(casa, cor)));
  return p?.color === cor && p.role === peca;
};

/** Troca de c por d (ou de e por d): peões d4 contra d5 e c6, com a coluna c ou e semiaberta. */
function carlsbad(posicao: Chess, cor: Color): Estrutura['carlsbad'] {
  const rival = opposite(cor);
  const lado = (quem: Color, outro: Color) =>
    // Quem trocou o peão c: d4 e e3, sem peão c.
    tem(posicao, quem, 'pawn', 'd4') &&
    (tem(posicao, quem, 'pawn', 'e3') || tem(posicao, quem, 'pawn', 'e2')) &&
    naColuna(peoes(posicao, quem), 2).isEmpty() &&
    // Quem trocou o peão e: d5 e c6 (d4 e c3 vistos do lado dele), sem peão e.
    tem(posicao, outro, 'pawn', 'd4') &&
    (tem(posicao, outro, 'pawn', 'c3') || tem(posicao, outro, 'pawn', 'c2')) &&
    naColuna(peoes(posicao, outro), 4).isEmpty();
  if (lado(cor, rival)) return 'minoria';
  return lado(rival, cor) ? 'maioria-central' : null;
}

export function lerEstrutura(posicao: Chess, cor: Color): Estrutura {
  const meus = peoes(posicao, cor);
  const rivais = peoes(posicao, opposite(cor));
  const rei = posicao.board.kingOf(cor);
  const colunas = [0, 1, 2, 3, 4, 5, 6, 7];
  const isolados = [...meus].filter((casa) =>
    [-1, 1].every((d) => naColuna(meus, squareFile(casa) + d).isEmpty()),
  );
  const isoladoD = isolados.find(
    (casa) =>
      squareFile(casa) === 3 &&
      fileiraDe(casa, cor) === 4 &&
      // Sem peão adversário na frente na mesma coluna: é o peão isolado clássico.
      naColuna(rivais, 3).isEmpty(),
  );
  return {
    fase: faseDe(posicao),
    porDesenvolver: INICIAIS[cor]
      .filter(([casa, peca]) => {
        const p = posicao.board.get(parseSquare(casa));
        return p?.color === cor && p.role === peca;
      })
      .map(([casa]) => casa),
    podeRocar: posicao.castles.castlingRights.intersects(posicao.board[cor]),
    reiNoCentro: rei !== undefined && [3, 4].includes(squareFile(rei)) && fileiraDe(rei, cor) <= 2,
    isolados: isolados.map(makeSquare),
    passados: [...meus].filter((casa) => ehPassado(posicao, casa, cor)).map(makeSquare),
    dobrados: colunas
      .filter((c) => naColuna(meus, c).size() > 1)
      .flatMap((c) => [...naColuna(meus, c)].map(makeSquare)),
    abertas: colunas.filter((c) => naColuna(meus.union(rivais), c).isEmpty()),
    semiabertas: colunas.filter(
      (c) => naColuna(meus, c).isEmpty() && naColuna(rivais, c).nonEmpty(),
    ),
    carlsbad: carlsbad(posicao, cor),
    peaoIsoladoD: isoladoD === undefined ? null : makeSquare(isoladoD),
    saldo: saldo(posicao, cor),
  };
}
