import { type AberturaDeEstudo, aberturasDeEstudo, type LinhaDeEstudo } from '@xadrez/content';
import {
  conflitam,
  type Cor,
  type Lacuna,
  lacunas,
  lerPartidas,
  montarArvore,
  type Ocorrencia,
} from '@xadrez/core';
import { banco } from '../dados/banco.ts';

/** Quantas partidas recentes entram na conta. */
const RECENTES = 200;

export type LadoDoRepertorio = {
  cor: Cor;
  escolhidas: AberturaDeEstudo[];
  lacunas: Lacuna[];
  /** Lances do rival, das partidas da pessoa, sem resposta. Vêm com as aberturas que respondem. */
  semResposta: (Ocorrencia & { aberturas: string[] })[];
  saidas: Ocorrencia[];
  /** Linhas escolhidas ainda não estudadas, a mais frequente nas partidas primeiro. */
  faltam: { a: AberturaDeEstudo; l: LinhaDeEstudo; vezes: number }[];
  partidas: number;
};

export async function lerRepertorio(): Promise<LadoDoRepertorio[]> {
  const [gravadas, cartoes, registros] = await Promise.all([
    banco.repertorio.toArray(),
    banco.cartoes.where('tipo').equals('abertura').primaryKeys(),
    banco.partidas.orderBy('atualizada').reverse().limit(RECENTES).toArray(),
  ]);
  const ids = new Set(gravadas.map((g) => g.abertura));
  const estudadas = new Set(cartoes);
  const todas = aberturasDeEstudo();
  const partidas = registros
    .filter((r) => r.fim)
    .map((r) => ({ id: r.id, cor: r.cor, lances: r.lances, quando: r.atualizada }));
  return (['white', 'black'] as const).map((cor) => {
    const escolhidas = todas.filter((a) => a.cor === cor && ids.has(a.id));
    const { ocorrencias, porLinha } = lerPartidas(montarArvore(cor, escolhidas), partidas);
    const quemResponde = (o: Ocorrencia) =>
      todas
        .filter((a) => a.cor === cor && !ids.has(a.id))
        .filter((a) => !escolhidas.some((e) => conflitam(a, e)))
        .filter((a) => a.linhas.some((l) => o.lances.every((lance, i) => l.lances[i] === lance)))
        .map((a) => a.id);
    return {
      cor,
      escolhidas,
      lacunas: lacunas(cor, escolhidas, todas),
      // Uma vez só pode ser acaso.
      semResposta: ocorrencias
        .filter((o) => o.tipo === 'rival' && o.vezes > 1)
        .map((o) => ({ ...o, aberturas: quemResponde(o) })),
      saidas: ocorrencias.filter((o) => o.tipo === 'eu'),
      faltam: escolhidas
        .flatMap((a) => a.linhas.map((l) => ({ a, l, vezes: porLinha.get(l.id) ?? 0 })))
        .filter(({ l }) => !estudadas.has(`abertura-${l.id}`))
        .sort((x, y) => y.vezes - x.vezes),
      partidas: partidas.filter((p) => p.cor === cor).length,
    };
  });
}

export async function proximaDoRepertorio() {
  const lados = await lerRepertorio();
  return lados.flatMap((l) => l.faltam).sort((a, b) => b.vezes - a.vezes)[0] ?? null;
}

/** As escolhidas que pedem outro lance na mesma posição. Colocar `nova` tira essas. */
export const saemPor = (nova: AberturaDeEstudo, escolhidas: readonly AberturaDeEstudo[]) =>
  escolhidas.filter((e) => conflitam(e, nova));

export const colocar = (id: string) =>
  banco.transaction('rw', banco.repertorio, async () => {
    const todas = aberturasDeEstudo();
    const nova = todas.find((a) => a.id === id);
    if (!nova) return;
    const gravadas = new Set(await banco.repertorio.toCollection().primaryKeys());
    const saem = saemPor(
      nova,
      todas.filter((a) => gravadas.has(a.id)),
    );
    await banco.repertorio.bulkDelete(saem.map((a) => a.id));
    await banco.repertorio.put({ abertura: id, quando: Date.now() });
  });

export const tirar = (id: string) => banco.repertorio.delete(id);
