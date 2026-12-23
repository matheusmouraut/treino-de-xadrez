import { type Chess, castlingSide, normalizeMove } from 'chessops/chess';
import { chessgroundDests } from 'chessops/compat';
import { makeFen } from 'chessops/fen';
import { makeSan, parseSan } from 'chessops/san';
import {
  type Color,
  isNormal,
  type NormalMove,
  type Role,
  type RoleChar,
  type SquareName,
} from 'chessops/types';
import { kingCastlesTo, makeSquare, makeUci, opposite, parseUci, squareFile } from 'chessops/util';
import { FEN_INICIAL, posicaoDeFen } from './regras.ts';

export type { Color as Cor, Role as Peca, SquareName as Casa };
export type Resultado = '1-0' | '0-1' | '1/2-1/2';
export type Motivo =
  | 'mate'
  | 'afogamento'
  | 'material insuficiente'
  | 'repetição'
  | '50 lances'
  | 'tempo'
  | 'desistência'
  | 'acordo'
  /** Partida de fora que não diz como acabou. */
  | 'não informado';
export type Fim = { resultado: Resultado; motivo: Motivo };

export type LanceFeito = {
  /** Origem e destino, com o roque como o rei anda: e1g1. No Chess960, rei toma torre: f1h1. */
  uci: string;
  san: string;
  cor: Color;
  captura?: Role;
};

export class LanceIlegal extends Error {
  override name = 'LanceIlegal';
}

const vitoriaDe = (cor: Color): Resultado => (cor === 'white' ? '1-0' : '0-1');

/** Rei na coluna "e" e torre no canto. Fora disso, só o Chess960 tem roque. */
export const roqueComum = (rei: number, torre: number) =>
  squareFile(rei) === 4 && [0, 7].includes(squareFile(torre));

/**
 * UCI com o roque escrito como o rei anda. O chessops representa como rei toma torre, e assim fica
 * no Chess960: lá o rei pode andar uma casa ou nenhuma, e o lance se confundiria com outro.
 */
export function uciPadrao(posicao: Chess, lance: NormalMove): string {
  const lado = castlingSide(posicao, lance);
  if (!lado || !roqueComum(lance.from, lance.to)) return makeUci(lance);
  return makeSquare(lance.from) + makeSquare(kingCastlesTo(posicao.turn, lado));
}

export function lancesLegais(posicao: Chess): string[] {
  const lances: string[] = [];
  for (const [de, destinos] of posicao.allDests()) {
    const peao = posicao.board.pawn.has(de);
    for (const para of destinos) {
      if (peao && (para < 8 || para >= 56)) {
        for (const letra of 'qrbn') lances.push(makeSquare(de) + makeSquare(para) + letra);
      } else lances.push(uciPadrao(posicao, { from: de, to: para }));
    }
  }
  return lances;
}

/** Uma partida. Imutável: jogar e voltar devolvem outra partida. */
export class Partida {
  readonly fenInicial: string;
  readonly lances: readonly LanceFeito[];
  /** A posição inicial e a posição depois de cada lance. */
  readonly posicoes: readonly Chess[];

  private constructor(fen: string, lances: readonly LanceFeito[], posicoes: readonly Chess[]) {
    this.fenInicial = fen;
    this.lances = lances;
    this.posicoes = posicoes;
  }

  static nova(fen: string = FEN_INICIAL): Partida {
    return new Partida(fen, [], [posicaoDeFen(fen)]);
  }

  /** UCI de todos os lances, como o motor espera. */
  get ucis(): string[] {
    return this.lances.map((l) => l.uci);
  }

  /** Uma partida que começa em uma posição já pronta. */
  static daPosicao(posicao: Chess): Partida {
    return new Partida(makeFen(posicao.toSetup()), [], [posicao]);
  }

  static deLances(ucis: readonly string[], fen?: string): Partida {
    return ucis.reduce((partida, uci) => partida.jogar(uci), Partida.nova(fen));
  }

  get posicao(): Chess {
    return this.posicoes[this.posicoes.length - 1] as Chess;
  }

  get vez(): Color {
    return this.posicao.turn;
  }

  get fen(): string {
    return makeFen(this.posicao.toSetup());
  }

  fenEm(indice: number): string {
    const posicao = this.posicoes[indice];
    if (!posicao) throw new RangeError(`A partida não tem a posição ${indice}`);
    return makeFen(posicao.toSetup());
  }

  jogar(uci: string): Partida {
    const lido = parseUci(uci);
    const atual = this.posicao;
    const lance = lido && isNormal(lido) ? normalizeMove(atual, lido) : undefined;
    if (!lance || !isNormal(lance) || !atual.isLegal(lance)) {
      throw new LanceIlegal(`Lance ilegal: ${uci} em ${this.fen}`);
    }
    const roque = castlingSide(atual, lance);
    const tomada = roque ? undefined : atual.board.get(lance.to)?.role;
    const enPassant = atual.board.pawn.has(lance.from) && lance.to === atual.epSquare;
    const captura = tomada ?? (enPassant ? 'pawn' : undefined);
    const feito: LanceFeito = {
      uci: uciPadrao(atual, lance),
      san: makeSan(atual, lance),
      cor: atual.turn,
      ...(captura && { captura }),
    };
    const proxima = atual.clone();
    proxima.play(lance);
    return new Partida(this.fenInicial, [...this.lances, feito], [...this.posicoes, proxima]);
  }

  /** Joga um lance em notação internacional, como nos arquivos PGN. */
  jogarSan(san: string): Partida {
    const lance = parseSan(this.posicao, san);
    if (!lance || !isNormal(lance)) throw new LanceIlegal(`Lance ilegal: ${san} em ${this.fen}`);
    return this.jogar(makeUci(lance));
  }

  voltar(quantos = 1): Partida {
    const ficam = Math.max(0, this.lances.length - quantos);
    return new Partida(
      this.fenInicial,
      this.lances.slice(0, ficam),
      this.posicoes.slice(0, ficam + 1),
    );
  }

  /** A partida até antes do meio-lance `indice`. */
  ate(indice: number): Partida {
    return this.voltar(this.lances.length - indice);
  }

  /** Destinos por casa, no formato do tabuleiro. */
  destinos(): Map<SquareName, SquareName[]> {
    return chessgroundDests(this.posicao);
  }

  ehPromocao(de: string, para: string): boolean {
    const lance = parseUci(de + para);
    return (
      !!lance &&
      isNormal(lance) &&
      this.posicao.board.pawn.has(lance.from) &&
      (lance.to < 8 || lance.to >= 56)
    );
  }

  /** Fim pelas regras. Tempo, desistência e acordo são decididos por quem conduz a partida. */
  fim(): Fim | null {
    const posicao = this.posicao;
    if (posicao.isCheckmate()) {
      return { resultado: vitoriaDe(opposite(posicao.turn)), motivo: 'mate' };
    }
    const empate = (motivo: Motivo): Fim => ({ resultado: '1/2-1/2', motivo });
    if (posicao.isStalemate()) return empate('afogamento');
    if (posicao.isInsufficientMaterial()) return empate('material insuficiente');
    if (posicao.halfmoves >= 100) return empate('50 lances');
    if (this.repeticoes() >= 3) return empate('repetição');
    return null;
  }

  private repeticoes(): number {
    const chave = (p: Chess) => makeFen(p.toSetup(), { epd: true });
    const atual = chave(this.posicao);
    // Só posições desde a última captura ou lance de peão podem repetir.
    const desde = Math.max(0, this.posicoes.length - 1 - this.posicao.halfmoves);
    return this.posicoes.slice(desde).filter((p) => chave(p) === atual).length;
  }
}

/** Quem perde no tempo só empata se o adversário não tem como dar mate. */
export function fimPorTempo(partida: Partida, semTempo: Color): Fim {
  const rival = opposite(semTempo);
  return partida.posicao.hasInsufficientMaterial(rival)
    ? { resultado: '1/2-1/2', motivo: 'tempo' }
    : { resultado: vitoriaDe(rival), motivo: 'tempo' };
}

export const fimPorDesistencia = (quem: Color): Fim => ({
  resultado: vitoriaDe(opposite(quem)),
  motivo: 'desistência',
});

/** 1 para vitória da cor, 0,5 para empate, 0 para derrota. */
export function pontos(resultado: Resultado, cor: Color): number {
  if (resultado === '1/2-1/2') return 0.5;
  return resultado === vitoriaDe(cor) ? 1 : 0;
}

const VALOR: Record<Role, number> = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9, king: 0 };
const ORDEM: Role[] = ['pawn', 'knight', 'bishop', 'rook', 'queen'];

/** Peças que cada lado tem a mais e a diferença em pontos, vista das brancas. */
export function material(posicao: Chess): { aMais: Record<Color, Role[]>; vantagem: number } {
  const aMais: Record<Color, Role[]> = { white: [], black: [] };
  let vantagem = 0;
  for (const peca of ORDEM) {
    const pecas = posicao.board[peca];
    const dif =
      pecas.intersect(posicao.board.white).size() - pecas.intersect(posicao.board.black).size();
    vantagem += dif * VALOR[peca];
    const lado = dif > 0 ? aMais.white : aMais.black;
    for (let i = 0; i < Math.abs(dif); i++) lado.push(peca);
  }
  return { aMais, vantagem };
}

const DE_PORTUGUES: Record<string, string> = { R: 'K', D: 'Q', T: 'R', C: 'N' };

/** Lê um lance digitado: Cf3, exd5, 0-0, e8=D ou g1f3. Devolve o UCI, ou null se não for legal. */
export function lerLance(posicao: Chess, texto: string): string | null {
  const limpo = texto.trim();
  const direto = /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(limpo) ? parseUci(limpo) : undefined;
  const san = limpo
    .replace(/[RDTC]/g, (letra) => DE_PORTUGUES[letra] ?? letra)
    .replace(/0/g, 'O')
    .replace(/^o-o(-o)?/, (roque) => roque.toUpperCase());
  const lance = direto ? normalizeMove(posicao, direto) : parseSan(posicao, san);
  if (!lance || !isNormal(lance) || !posicao.isLegal(lance)) return null;
  return uciPadrao(posicao, lance);
}

const NOME: Record<string, string> = { K: 'rei', Q: 'dama', R: 'torre', B: 'bispo', N: 'cavalo' };

/** Um lance por extenso, para leitor de tela: "cavalo toma em f3, xeque". */
export function lancePorExtenso(san: string): string {
  const fim = san.endsWith('#') ? ', xeque-mate' : san.endsWith('+') ? ', xeque' : '';
  if (san.startsWith('O-O-O')) return `roque grande${fim}`;
  if (san.startsWith('O-O')) return `roque pequeno${fim}`;
  const partes = /^([KQRBN])?([a-h]?[1-8]?)(x)?([a-h][1-8])(?:=([QRBN]))?/.exec(san);
  if (!partes) return san;
  const [, peca, origem, toma, casa, promocao] = partes;
  const quem = `${peca ? NOME[peca] : 'peão'}${origem ? ` de ${origem}` : ''}`;
  const vira = promocao ? `, vira ${NOME[promocao]}` : '';
  return `${quem} ${toma ? 'toma em' : 'para'} ${casa}${vira}${fim}`;
}

export const LETRA_PROMOCAO: Record<'queen' | 'rook' | 'bishop' | 'knight', RoleChar> = {
  queen: 'q',
  rook: 'r',
  bishop: 'b',
  knight: 'n',
};
