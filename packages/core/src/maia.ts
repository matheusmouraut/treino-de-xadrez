import type { Chess } from 'chessops/chess';
import type { Role } from 'chessops/types';
import { parseUci } from 'chessops/util';
import { isNormal } from 'chessops/types';
import { lancesLegais, Partida } from './partida.ts';
import { roquesDe960 } from './embaralhada.ts';

const HISTORICO = 8;
const CANAIS = 12;
/** Valores por casa na entrada do modelo: 8 posições de 12 planos. */
export const ENTRADA_POR_CASA = HISTORICO * CANAIS;
export const TAMANHO_ENTRADA = 64 * ENTRADA_POR_CASA;
export const TAMANHO_SAIDA = 64 * 64 + 256;

const PLANO: Record<Role, number> = { pawn: 0, knight: 1, bishop: 2, rook: 3, queen: 4, king: 5 };
const PROMOCAO: Partial<Record<Role, number>> = { queen: 0, rook: 1, bishop: 2, knight: 3 };

export type LanceProvavel = { uci: string; p: number };

/**
 * Entrada do Maia-3: as oito últimas posições, da mais antiga para a atual. Cada uma é vista por
 * quem tem a vez nela. No começo da partida, a primeira posição se repete.
 */
export function codificar(posicoes: readonly Chess[]): Float32Array {
  const entrada = new Float32Array(TAMANHO_ENTRADA);
  const ultimas = posicoes.slice(-HISTORICO);
  const faltam = HISTORICO - ultimas.length;
  for (let h = 0; h < HISTORICO; h++) {
    const posicao = ultimas[Math.max(0, h - faltam)];
    if (!posicao) throw new RangeError('O Maia precisa de ao menos uma posição');
    const virar = posicao.turn === 'black' ? 56 : 0;
    for (const [casa, peca] of posicao.board) {
      const plano = PLANO[peca.role] + (peca.color === posicao.turn ? 0 : 6);
      entrada[(casa ^ virar) * ENTRADA_POR_CASA + h * CANAIS + plano] = 1;
    }
  }
  return entrada;
}

function indiceDoLance(uci: string, virar: number): number {
  const lance = parseUci(uci);
  if (!lance || !isNormal(lance)) throw new TypeError(`UCI inválido: ${uci}`);
  const de = lance.from ^ virar;
  const para = lance.to ^ virar;
  if (!lance.promotion) return de * 64 + para;
  return 4096 + ((de & 7) * 8 + (para & 7)) * 4 + (PROMOCAO[lance.promotion] ?? 0);
}

/**
 * Probabilidade de cada lance legal, do mais ao menos provável. O modelo só conhece o roque comum:
 * o do Chess960 sai com chance zero, e quem chama decide sobre ele.
 */
export function decodificar(posicao: Chess, saida: ArrayLike<number>): LanceProvavel[] {
  const virar = posicao.turn === 'black' ? 56 : 0;
  const semNota = roquesDe960(Partida.daPosicao(posicao));
  const notas = lancesLegais(posicao).map((uci) => ({
    uci,
    nota: semNota.includes(uci) ? -1e6 : (saida[indiceDoLance(uci, virar)] ?? -Infinity),
  }));
  const maior = Math.max(...notas.map((l) => l.nota));
  const pesos = notas.map((l) => ({ uci: l.uci, p: Math.exp(l.nota - maior) }));
  const soma = pesos.reduce((total, l) => total + l.p, 0);
  return pesos.map((l) => ({ uci: l.uci, p: l.p / soma })).sort((a, b) => b.p - a.p);
}

/** Pontos esperados por quem tem a vez, de 0 a 1. A saída do modelo é [derrota, empate, vitória]. */
export function esperanca(resultado: ArrayLike<number>): number {
  const [derrota = 0, empate = 0, vitoria = 0] = Array.from(resultado, Math.exp);
  return (vitoria + empate / 2) / (derrota + empate + vitoria);
}
