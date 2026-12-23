import type { LancesDosJogadores, LivroDeNomes } from '@xadrez/content';
import { type Avaliacao, linhaEmPortugues, type Partida, provasDaPartida } from '@xadrez/core';
import { banco, COM_ERROS, guardarProvas, partidaDe, type Registro } from '../dados/banco.ts';
import { nomeDoRival } from '../dados/exportar.ts';
import { guardarCartao } from '../treino/dados.ts';
import { avaliarPartida } from './avaliar.ts';
import { montarRevisao, type Revisao } from './montar.ts';

export const abrirLivro = () =>
  import('@xadrez/content/nomes-de-aberturas.json').then((m) => m.default as LivroDeNomes);

export const abrirJogadores = () =>
  import('@xadrez/content/lances-dos-jogadores.json').then(
    (m) => m.default as unknown as LancesDosJogadores,
  );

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
  // Juntos ou nada: partida marcada como analisada sempre tem seus erros para treinar.
  await banco.transaction('rw', banco.eventos, banco.cartoes, async () => {
    for (const i of revisao.momentos) {
      const melhor = avaliacoes[i]?.[0]?.lances[0];
      const visto = revisao.lances[i];
      if (!melhor || !visto) continue;
      const jogado = linhaEmPortugues(partida.posicoes[i] as Partida['posicao'], [
        visto.lance.uci,
      ])[0];
      await guardarCartao('erro', {
        id: `erro-${registro.id}-${i}`,
        fen: partida.fenEm(i),
        lances: [melhor],
        cor: registro.cor,
        temas: [],
        rating: null,
        titulo: `Na partida contra ${nomeDoRival(registro)}, você jogou ${jogado}`,
        explicacao: visto.instrucao.porque,
        origem: { partidaId: registro.id, lance: i },
        aceitaOutro: true,
      });
    }
    // De uma posição montada, os erros viram treino, mas nada vai para o mapa.
    await guardarProvas(registro.id, registro.inicial ? [] : provas);
  });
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

/** Partidas analisadas antes de os erros virarem exercícios. As avaliações já estão gravadas. */
export async function completarErros() {
  const antigas = await banco.eventos
    .where('tipo')
    .equals('partida-analisada')
    .filter((e) => e.versao < COM_ERROS)
    .toArray();
  if (!antigas.length) return;
  const ids = antigas.flatMap((e) => (e.tipo === 'partida-analisada' ? [e.partidaId] : []));
  const [partidas, analises] = await Promise.all([
    banco.partidas.bulkGet(ids),
    banco.analises.bulkGet(ids),
  ]);
  const prontas = partidas.filter(
    (p, i): p is Registro => !!p && analises[i]?.avaliacoes.length === p.lances.length + 1,
  );
  await analisarFila(prontas, () => undefined, new AbortController().signal);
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
