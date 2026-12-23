import { reconhecerAbertura } from '@xadrez/content';
import {
  analisarPartida,
  calcularEstatisticas,
  type Explorador,
  type JogoLido,
  montarExplorador,
} from '@xadrez/core';
import { abrirLivro } from '../revisao/provar.ts';
import { banco, partidaDe, type Registro } from './banco.ts';

/** Quantas partidas recentes entram na conta. */
export const RECENTES = 500;

const terminadas = async (): Promise<Registro[]> =>
  (await banco.partidas.orderBy('atualizada').reverse().limit(RECENTES).toArray()).filter(
    // Partida de posição montada distorce a conta e não tem abertura.
    (r) => r.fim && !r.inicial,
  );

export type Filtro = 'todas' | 'bots' | 'fora';

export async function lerEstatisticas(filtro: Filtro) {
  const [todas, livro] = await Promise.all([terminadas(), abrirLivro()]);
  const registros = todas.filter((r) => filtro === 'todas' || (filtro === 'fora') === !!r.fora);
  const analises = await banco.analises.bulkGet(registros.map((r) => r.id));
  const faltam: Registro[] = [];
  const jogos = registros.flatMap((r, i): JogoLido[] => {
    if (!r.fim) return [];
    const partida = partidaDe(r);
    const { nome, naTeoria } = reconhecerAbertura(partida, livro);
    const avaliacoes = analises[i]?.avaliacoes;
    // Análise parada no meio não serve de amostra.
    const inteira = avaliacoes?.length === partida.posicoes.length;
    if (!inteira && r.lances.length > 1) faltam.push(r);
    return [
      {
        id: r.id,
        cor: r.cor,
        quando: r.atualizada,
        fim: r.fim,
        partida,
        abertura: nome,
        analise: inteira ? analisarPartida(partida, avaliacoes, naTeoria) : null,
      },
    ];
  });
  return { ...calcularEstatisticas(jogos), faltam, temFora: todas.some((r) => r.fora) };
}

export async function lerExplorador(): Promise<Explorador> {
  return montarExplorador(
    (await terminadas()).flatMap((r) =>
      r.fim ? [{ id: r.id, cor: r.cor, lances: r.lances, resultado: r.fim.resultado }] : [],
    ),
  );
}
