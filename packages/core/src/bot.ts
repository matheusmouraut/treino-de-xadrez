import { type Chess, normalizeMove } from 'chessops/chess';
import { isNormal } from 'chessops/types';
import { opposite, parseUci, squareFile, squareRank } from 'chessops/util';
import type { LanceProvavel } from './maia.ts';
import type { Ritmo } from './relogio.ts';

export const RATING_MIN = 400;
export const RATING_MAX = 2800;
/** Acima deste rating quem joga é o Stockfish limitado: o Maia não mede mais que isso. */
export const TETO_MAIA = 2000;

export type Fase = 'abertura' | 'meio' | 'final';

/** Preferências somadas ao que uma pessoa do mesmo rating jogaria. Zero é neutro. */
export type Estilo = { ataque: number; trocas: number; peoes: number };
export const NEUTRO: Estilo = { ataque: 0, trocas: 0, peoes: 0 };

export type Motor =
  | { tipo: 'maia'; rating: number; temperatura: number }
  | { tipo: 'stockfish'; elo: number; profundidade: number };

/** Sorteio de 0 a 1. Recebido de fora para os testes serem repetíveis. */
export type Acaso = () => number;

const limitar = (valor: number, min: number, max: number) => Math.min(max, Math.max(min, valor));

/**
 * Nível interno do Stockfish para um UCI_Elo, pela conta do próprio motor (search.h). Ele escolhe
 * o lance na profundidade 1 + nível, então ir além disso só gasta bateria.
 */
export function nivelStockfish(elo: number): number {
  const e = (elo - 1320) / (3190 - 1320);
  return limitar(((37.2473 * e - 40.8525) * e + 22.2943) * e - 0.311438, 0, 19);
}

/**
 * O que pedir ao Maia para chegar à força anunciada: [força, rating de entrada, temperatura].
 * Vem do torneio de docs/calibracao.md. Sem isto o bot de 400 jogaria perto de 700, e o de 2200,
 * perto de 1700.
 */
const TABELA_MAIA = [
  [400, 224, 1],
  [700, 412, 1],
  [800, 488, 1],
  [950, 607, 1],
  [1200, 815, 1],
  [1400, 1043, 1],
  [1500, 1300, 0.9],
  [1600, 1400, 0.7],
  [1800, 1800, 0.7],
  [1900, 2200, 0.7],
  [2000, 2200, 0.4],
] as const;

function pedidoAoMaia(forca: number): { rating: number; temperatura: number } {
  const alvo = limitar(forca, RATING_MIN, TETO_MAIA);
  const i = Math.max(
    1,
    TABELA_MAIA.findIndex(([f]) => f >= alvo),
  );
  const [f0, r0, t0] = TABELA_MAIA[i - 1] ?? TABELA_MAIA[0];
  const [f1, r1, t1] = TABELA_MAIA[i] ?? TABELA_MAIA[0];
  const parte = (alvo - f0) / (f1 - f0);
  return { rating: r0 + (r1 - r0) * parte, temperatura: t0 + (t1 - t0) * parte };
}

/** `ajuste` soma à força do Maia em uma fase do jogo. */
export function motorPara(rating: number, ajuste = 0): Motor {
  const alvo = limitar(rating, RATING_MIN, RATING_MAX);
  if (alvo <= TETO_MAIA) return { tipo: 'maia', ...pedidoAoMaia(alvo + ajuste) };
  // Com pouco tempo por lance, o UCI_Elo mede abaixo do que anuncia. Mesma fonte da tabela.
  const elo = Math.round(2250 + (alvo - 2059) / 1.056);
  return { tipo: 'stockfish', elo, profundidade: Math.floor(nivelStockfish(elo)) + 2 };
}

export function faseDe(posicao: Chess): Fase {
  const { board } = posicao;
  const pesadas = board.queen.size() * 9 + board.rook.size() * 5;
  const leves = (board.bishop.size() + board.knight.size()) * 3;
  if (pesadas + leves <= 26) return 'final';
  return posicao.fullmoves <= 10 ? 'abertura' : 'meio';
}

const VALOR = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9, king: 0 };

/** O que o lance tem de cada traço. O estilo é o peso dado a cada um. */
export function tracosDoLance(posicao: Chess, uci: string): Estilo {
  const tem = { ataque: 0, trocas: 0, peoes: 0 };
  const lido = parseUci(uci);
  if (!lido || !isNormal(lido)) return tem;
  const lance = normalizeMove(posicao, lido);
  if (!isNormal(lance)) return tem;
  const peca = posicao.board.getRole(lance.from) ?? 'pawn';
  const alvo = lance.to === lido.to ? posicao.board.getRole(lance.to) : undefined;
  if (alvo && Math.abs(VALOR[alvo] - VALOR[peca]) <= 1) tem.trocas = 1;
  if (peca === 'pawn' && !alvo) tem.peoes = 1;
  if (peca !== 'king') {
    const rei = posicao.board.kingOf(opposite(posicao.turn));
    if (rei !== undefined) {
      const longe = (casa: number) =>
        Math.max(
          Math.abs(squareFile(casa) - squareFile(rei)),
          Math.abs(squareRank(casa) - squareRank(rei)),
        );
      if (longe(lance.to) < longe(lance.from) && longe(lance.to) <= 4) tem.ataque++;
    }
    const depois = posicao.clone();
    depois.play(lance);
    if (depois.isCheck()) tem.ataque++;
  }
  return tem;
}

function gosto(posicao: Chess, uci: string, estilo: Estilo): number {
  const tem = tracosDoLance(posicao, uci);
  return tem.ataque * estilo.ataque + tem.trocas * estilo.trocas + tem.peoes * estilo.peoes;
}

/**
 * Sorteia entre os lances previstos, conforme a probabilidade. Lances que quase ninguém do nível
 * faria ficam de fora, para o estilo não criar absurdo.
 */
export function sortearLance(
  posicao: Chess,
  provaveis: readonly LanceProvavel[],
  opcoes: { temperatura: number; estilo?: Estilo; acaso: Acaso },
): string {
  const { temperatura, estilo = NEUTRO, acaso } = opcoes;
  const primeiro = provaveis[0];
  if (!primeiro) throw new RangeError('Não há lance para sortear');
  const comEstilo = estilo.ataque !== 0 || estilo.trocas !== 0 || estilo.peoes !== 0;
  const pesos = provaveis
    .filter((l) => l.p >= Math.min(0.005, primeiro.p))
    .map((l) => ({
      uci: l.uci,
      peso: l.p ** (1 / temperatura) * (comEstilo ? Math.exp(gosto(posicao, l.uci, estilo)) : 1),
    }));
  let sorteio = acaso() * pesos.reduce((soma, l) => soma + l.peso, 0);
  for (const l of pesos) {
    sorteio -= l.peso;
    if (sorteio <= 0) return l.uci;
  }
  return primeiro.uci;
}

/** Linha de abertura: lances em UCI, da posição inicial. */
export type Linha = { id: string; lances: readonly string[] };

/** Próximo lance do repertório que combina com a partida até aqui, ou null se ela saiu dele. */
export function lanceDoRepertorio(
  feitos: readonly string[],
  linhas: readonly Linha[],
  acaso: Acaso,
): string | null {
  const servem = linhas
    .filter((l) => l.lances.length > feitos.length && feitos.every((uci, i) => l.lances[i] === uci))
    .map((l) => l.lances[feitos.length] as string);
  return servem[Math.floor(acaso() * servem.length)] ?? null;
}

/** Quanto o bot espera antes de jogar, em ms. Pensa mais quando a escolha é difícil. */
export function tempoDeResposta(dados: {
  provaveis: readonly LanceProvavel[];
  recaptura: boolean;
  doRepertorio: boolean;
  relogio: { ritmo: Ritmo; restante: number } | null;
  acaso: Acaso;
}): number {
  const { provaveis, recaptura, doRepertorio, relogio, acaso } = dados;
  const variacao = 0.6 + acaso() * 0.8;
  const porLance = relogio
    ? Math.min(relogio.ritmo.base / 45, relogio.restante / 25) + relogio.ritmo.acrescimo * 0.7
    : 4000;
  // Entropia: perto de zero quando só um lance faz sentido, perto de 2 quando há várias opções.
  const duvida = provaveis.reduce((s, l) => (l.p > 0 ? s - l.p * Math.log(l.p) : s), 0);
  let espera = porLance * (0.2 + 0.45 * duvida) * variacao;
  if (doRepertorio) espera = Math.min(espera, 900) * variacao;
  if (recaptura && duvida < 1) espera *= 0.4;
  const teto = relogio ? Math.min(12_000, relogio.restante / 8) : 6000;
  return Math.round(limitar(espera, Math.min(350, teto), teto));
}

/** Aceita empate só depois da abertura e quando não espera mais do que meio ponto. */
export const aceitaEmpate = (lancesFeitos: number, esperado: number): boolean =>
  lancesFeitos >= 40 && esperado <= 0.5;
