import type { Chess } from 'chessops/chess';
import type { Color, Role } from 'chessops/types';
import { opposite, squareFile, squareRank } from 'chessops/util';
import { faseDe } from './bot.ts';
import { Partida } from './partida.ts';

/** O que se mede em cada partida, pelo lado de um jogador. */
export const TRACOS = [
  'trocas',
  'damas',
  'entrega',
  'grande',
  'opostos',
  'tempestade',
  'xeques',
  'frente',
  'bispos',
  'final',
  'duracao',
] as const;
export type Traco = (typeof TRACOS)[number];
/** Nulo quando a partida não chegou ao ponto em que a medida faz sentido. */
export type Medidas = Record<Traco, number | null>;

const VALOR: Record<Role, number> = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9, king: 0 };
const MINIMO_DE_LANCES = 15;

function saldo(posicao: Chess, cor: Color): number {
  let total = 0;
  for (const [papel, valor] of Object.entries(VALOR) as [Role, number][]) {
    const pecas = posicao.board[papel];
    total += valor * pecas.intersect(posicao.board[cor]).size();
    total -= valor * pecas.intersect(posicao.board[opposite(cor)]).size();
  }
  return total;
}

/** Lado do roque, visto pela coluna do rei depois de rocar. */
type Lado = 'grande' | 'pequeno' | null;

/**
 * Mede uma partida. Partida com menos de 15 lances de cada lado não diz nada sobre estilo e volta
 * nula. Todas as medidas são contagens no tabuleiro, sem motor.
 */
export function medirPartida(partida: Partida, cor: Color): Medidas | null {
  const { lances, posicoes } = partida;
  if (lances.length < MINIMO_DE_LANCES * 2) return null;
  let trocas = 0;
  let xeques = 0;
  let meus = 0;
  let meusNoMeio = 0;
  let naFrente = 0;
  let tempestade = 0;
  let semDamas: number | null = null;
  let chegouAoFinal = false;
  let atras = 0;
  let entrega = false;
  const roque: Record<Color, Lado> = { white: null, black: null };

  lances.forEach((lance, i) => {
    const antes = posicoes[i];
    const depois = posicoes[i + 1];
    if (!antes || !depois) return;
    const numero = Math.floor(i / 2) + 1;
    if (lance.san.startsWith('O-O'))
      roque[lance.cor] = lance.san.startsWith('O-O-O') ? 'grande' : 'pequeno';
    if (semDamas === null && depois.board.queen.isEmpty()) semDamas = numero;
    if (!chegouAoFinal && faseDe(depois) === 'final') chegouAoFinal = true;
    // Material a menos em seis posições seguidas é entrega, não troca pela metade.
    atras = saldo(depois, cor) <= -2 ? atras + 1 : 0;
    if (atras >= 6 && !chegouAoFinal) entrega = true;
    if (lance.cor !== cor) return;

    meus++;
    if (lance.san.includes('+') || lance.san.includes('#')) xeques++;
    const de = quadro(lance.uci.slice(0, 2));
    const para = quadro(lance.uci.slice(2, 4));
    const peca = antes.board.getRole(de);
    const alvo = antes.board.get(para);
    const tomada = alvo && alvo.color !== cor ? alvo.role : null;
    if (numero <= 25 && peca && tomada && tomada !== 'pawn' && peca !== 'pawn') {
      if (Math.abs(VALOR[tomada] - VALOR[peca]) <= 1) trocas++;
    }
    const fileira = cor === 'white' ? squareRank(para) : 7 - squareRank(para);
    if (numero > 10 && numero <= 30) {
      meusNoMeio++;
      if (fileira >= 4) naFrente++;
    }
    const rei = antes.board.kingOf(opposite(cor));
    if (peca === 'pawn' && !chegouAoFinal && numero <= 35 && fileira >= 3 && rei !== undefined) {
      const coluna = squareFile(para);
      const colunaDoRei = squareFile(rei);
      const mesmaAla = colunaDoRei >= 5 ? coluna >= 5 : colunaDoRei <= 2 && coluna <= 2;
      if (mesmaAla && roque[opposite(cor)]) tempestade++;
    }
  });

  const noVinte = posicoes[Math.min(posicoes.length - 1, 50)];
  const bispos = (de: Color) =>
    noVinte ? noVinte.board.bishop.intersect(noVinte.board[de]).size() : 0;
  const outro = roque[opposite(cor)];
  const meu = roque[cor];
  return {
    trocas,
    damas: semDamas !== null && semDamas <= 25 ? 1 : 0,
    entrega: entrega ? 1 : 0,
    grande: meu ? Number(meu === 'grande') : null,
    opostos: meu && outro ? Number(meu !== outro) : null,
    tempestade: outro ? tempestade : null,
    xeques: (40 * xeques) / meus,
    frente: meusNoMeio ? naFrente / meusNoMeio : null,
    bispos: lances.length >= 50 ? Number(bispos(cor) >= 2 && bispos(opposite(cor)) < 2) : null,
    final: chegouAoFinal ? 1 : 0,
    duracao: Math.min(80, Math.ceil(lances.length / 2)),
  };
}

const quadro = (casa: string) => casa.charCodeAt(0) - 97 + 8 * (casa.charCodeAt(1) - 49);

/** Média, desvio entre partidas e quantas partidas contaram. */
export type Resumo = { media: number; desvio: number; n: number };
export type Perfil = Record<Traco, Resumo>;

export function resumir(partidas: readonly Medidas[]): Perfil {
  return Object.fromEntries(
    TRACOS.map((traco) => {
      const valores = partidas.map((p) => p[traco]).filter((v) => v !== null);
      const n = valores.length;
      const media = n ? valores.reduce((a, b) => a + b, 0) / n : 0;
      const desvio =
        n > 1 ? Math.sqrt(valores.reduce((a, b) => a + (b - media) ** 2, 0) / (n - 1)) : 0;
      return [traco, { media, desvio, n }];
    }),
  ) as Perfil;
}

/** Diferença para a média de um grupo, em desvios de uma partida para outra. */
export type Diferencas = Record<Traco, number>;
export function comparar(perfil: Perfil, base: Perfil): Diferencas {
  return Object.fromEntries(
    TRACOS.map((t) => [
      t,
      perfil[t].n && base[t].desvio ? (perfil[t].media - base[t].media) / base[t].desvio : 0,
    ]),
  ) as Diferencas;
}
