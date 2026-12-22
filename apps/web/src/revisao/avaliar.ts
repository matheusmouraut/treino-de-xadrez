import type { Avaliacao, Partida } from '@xadrez/core';
import { banco } from '../dados/banco.ts';
import { motores } from '../motores/index.ts';

/** A medida é em nós: aparelho lento demora mais, mas acha os mesmos erros. */
const NOS = 100_000;
const TETO_MS = 1200;
const PROFUNDIDADE = 14;

/** Avalia uma posição solta, para conferir a tentativa de quem está revendo. */
export async function avaliar(partida: Partida, tetoMs = 500): Promise<Avaliacao> {
  if (partida.fim()) return [];
  const motor = await motores.stockfish();
  return motor.analisar({
    fenInicial: partida.fenInicial,
    lances: partida.lances.map((l) => l.uci),
    linhas: 2,
    tetoMs: Math.max(tetoMs, 2500),
    nos: tetoMs * 600,
    profundidade: 24,
  });
}

/** Avalia a partida inteira, uma posição por vez, e grava. Reaproveita o que já foi feito. */
export async function avaliarPartida(
  partidaId: string,
  partida: Partida,
  avisar: (feitas: number) => void,
  sinal: AbortSignal,
): Promise<Avaliacao[]> {
  const total = partida.posicoes.length;
  const gravada = await banco.analises.get(partidaId);
  const avaliacoes = gravada?.avaliacoes.slice(0, total) ?? [];
  if (avaliacoes.length === total) return avaliacoes;
  const motor = await motores.stockfish();
  const ucis = partida.lances.map((l) => l.uci);
  while (avaliacoes.length < total) {
    sinal.throwIfAborted();
    const i = avaliacoes.length;
    avisar(i);
    avaliacoes.push(
      partida.posicoes[i]?.isEnd()
        ? []
        : await motor.analisar({
            fenInicial: partida.fenInicial,
            lances: ucis.slice(0, i),
            linhas: 2,
            tetoMs: TETO_MS,
            nos: NOS,
            profundidade: PROFUNDIDADE,
          }),
    );
    // Sair no meio não perde o que já foi avaliado.
    if (i % 10 === 9 || i === total - 1) {
      await banco.analises.put({ partidaId, avaliacoes: [...avaliacoes], quando: Date.now() });
    }
  }
  return avaliacoes;
}
