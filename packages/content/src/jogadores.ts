import { chaveDaPosicao } from './nomes.ts';

/**
 * O que os jogadores do Lichess fizeram em cada posição, só em contagens. Gerado por
 * `data/explorador.ts`.
 */
export type LancesDosJogadores = {
  /** Mês da base, como "2026-11". */
  mes: string;
  /** Partidas lidas em cada faixa. */
  partidas: number[];
  /** Rating em que cada faixa começa. */
  faixas: number[];
  /**
   * Primeiro as partidas por faixa que passaram pela posição. Depois, cada lance com vitórias das
   * brancas, empates e vitórias das pretas, faixa por faixa.
   */
  posicoes: Record<string, [number[], ...[string, ...number[]][]]>;
};

export type LanceDosJogadores = {
  uci: string;
  vezes: number;
  /** De 0 a 1, entre as partidas que passaram pela posição. */
  parte: number;
  brancas: number;
  empates: number;
  pretas: number;
};

/** Com menos partidas que isto, a porcentagem engana. */
const MINIMO = 20;

/** Os lances jogados na posição, do mais comum para o mais raro. Sem faixa, vale para todas. */
export function lancesDosJogadores(
  base: LancesDosJogadores,
  fen: string,
  faixa: number | null,
): LanceDosJogadores[] {
  const achada = base.posicoes[chaveDaPosicao(fen)];
  if (!achada) return [];
  const [totais, ...lances] = achada;
  const vale = (i: number) => faixa === null || faixa === i;
  const total = totais.reduce((s, n, i) => s + (vale(i) ? n : 0), 0);
  if (total < MINIMO) return [];
  return lances
    .map(([uci, ...contas]) => {
      const somar = (fim: number) =>
        contas.reduce((s, n, i) => s + (i % 3 === fim && vale(Math.floor(i / 3)) ? n : 0), 0);
      const [brancas, empates, pretas] = [somar(0), somar(1), somar(2)];
      const vezes = brancas + empates + pretas;
      return { uci, vezes, parte: vezes / total, brancas, empates, pretas };
    })
    .filter((l) => l.vezes)
    .sort((a, b) => b.vezes - a.vezes);
}
