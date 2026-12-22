import type { LivroDeNomes } from '@xadrez/content';
import { type Avaliacao, type Partida, provasDaPartida } from '@xadrez/core';
import { banco, guardarProvas, partidaDe, type Registro } from '../dados/banco.ts';
import { avaliarPartida } from './avaliar.ts';
import { montarRevisao, type Revisao } from './montar.ts';

export const abrirLivro = () =>
  import('@xadrez/content/nomes-de-aberturas.json').then((m) => m.default as LivroDeNomes);

/** Leva para o mapa o que a partida provou. */
export async function provar(
  registro: Registro,
  partida: Partida,
  avaliacoes: readonly Avaliacao[],
  revisao: Revisao,
) {
  if (!registro.fim) return;
  const provas = provasDaPartida({
    id: registro.id,
    partida,
    avaliacoes,
    lances: revisao.lances,
    cor: registro.cor,
    fim: registro.fim,
    ritmo: registro.ritmo,
    relogios: registro.relogios,
    comAjuda: registro.modo === 'professor' || registro.voltados > 0,
    quando: registro.atualizada,
  });
  await guardarProvas(registro.id, provas);
}

/** Terminadas e ainda sem análise completa, da mais nova à mais velha. */
export async function partidasPorAnalisar(): Promise<Registro[]> {
  const [partidas, analisadas] = await Promise.all([
    banco.partidas.orderBy('atualizada').reverse().toArray(),
    banco.eventos.where('tipo').equals('partida-analisada').toArray(),
  ]);
  const feitas = new Set(analisadas.map((e) => e.id));
  return partidas.filter((p) => p.fim && p.lances.length >= 4 && !feitas.has(`analise-${p.id}`));
}

/** Analisa em fila. Parar no meio não perde o que já foi feito. */
export async function analisarFila(
  fila: Registro[],
  avisar: (partida: number, fracao: number) => void,
  sinal: AbortSignal,
) {
  const livro = await abrirLivro();
  for (const [i, registro] of fila.entries()) {
    const partida = partidaDe(registro);
    const total = partida.posicoes.length;
    const avaliacoes = await avaliarPartida(
      registro.id,
      partida,
      (feitas) => avisar(i, feitas / total),
      sinal,
    );
    const revisao = montarRevisao(partida, avaliacoes, registro.cor, livro);
    await provar(registro, partida, avaliacoes, revisao);
  }
}
