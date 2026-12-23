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
import { banco, type LinhaPropria } from '../dados/banco.ts';

/** Quantas partidas recentes entram na conta. */
const RECENTES = 200;

export type LadoDoRepertorio = {
  cor: Cor;
  escolhidas: AberturaDeEstudo[];
  proprias: LinhaPropria[];
  lacunas: Lacuna[];
  /** Lances do rival, das partidas da pessoa, sem resposta. Vêm com as aberturas que respondem. */
  semResposta: (Ocorrencia & { aberturas: string[] })[];
  saidas: Ocorrencia[];
  /** Linhas escolhidas ainda não estudadas, a mais frequente nas partidas primeiro. */
  faltam: { a: AberturaDeEstudo; l: LinhaDeEstudo; vezes: number }[];
  partidas: number;
};

/** As linhas montadas pela pessoa, na forma de uma abertura. Convivem com as do app. */
export const comoAbertura = (cor: Cor, linhas: readonly LinhaPropria[]): AberturaDeEstudo => ({
  id: `proprias-${cor}`,
  nome: 'Minhas linhas',
  cor,
  contra: '',
  ideia: '',
  linhas: linhas
    .filter((l) => l.cor === cor)
    .map(({ id, nome, lances, anotacao }) => ({ id, nome, lances, plano: anotacao })),
});

/** Corta a resposta do rival que ficou sobrando no fim. Nulo se não há dois lances da pessoa. */
export function aparar(cor: Cor, lances: readonly string[]): string[] | null {
  const minha = (i: number) => (i % 2 === 0) === (cor === 'white');
  const ate = lances.length && !minha(lances.length - 1) ? lances.length - 1 : lances.length;
  const prontos = lances.slice(0, ate);
  return prontos.filter((_, i) => minha(i)).length >= 2 ? prontos : null;
}

export async function guardarLinha(linha: Omit<LinhaPropria, 'id' | 'criada'>): Promise<string> {
  const lances = aparar(linha.cor, linha.lances);
  if (!lances) throw new Error('Linha curta demais');
  const id = `minha-${crypto.randomUUID()}`;
  await banco.linhas.add({ ...linha, lances, id, criada: Date.now() });
  return id;
}

/** Sai também da revisão. */
export const apagarLinha = (id: string) =>
  banco.transaction('rw', banco.linhas, banco.cartoes, async () => {
    await banco.linhas.delete(id);
    await banco.cartoes.delete(`abertura-${id}`);
  });

export async function lerRepertorio(): Promise<LadoDoRepertorio[]> {
  const [gravadas, cartoes, registros, linhas] = await Promise.all([
    banco.repertorio.toArray(),
    banco.cartoes.where('tipo').equals('abertura').primaryKeys(),
    banco.partidas.orderBy('atualizada').reverse().limit(RECENTES).toArray(),
    banco.linhas.toArray(),
  ]);
  const ids = new Set(gravadas.map((g) => g.abertura));
  const estudadas = new Set(cartoes);
  const todas = aberturasDeEstudo();
  const partidas = registros
    .filter((r) => r.fim && !r.inicial)
    .map((r) => ({ id: r.id, cor: r.cor, lances: r.lances, quando: r.atualizada }));
  return (['white', 'black'] as const).map((cor) => {
    const escolhidas = todas.filter((a) => a.cor === cor && ids.has(a.id));
    const proprias = linhas.filter((l) => l.cor === cor).sort((a, b) => a.criada - b.criada);
    const minhas = proprias.length ? [...escolhidas, comoAbertura(cor, proprias)] : escolhidas;
    const { ocorrencias, porLinha } = lerPartidas(montarArvore(cor, minhas), partidas);
    const quemResponde = (o: Ocorrencia) =>
      todas
        .filter((a) => a.cor === cor && !ids.has(a.id))
        .filter((a) => !escolhidas.some((e) => conflitam(a, e)))
        .filter((a) => a.linhas.some((l) => o.lances.every((lance, i) => l.lances[i] === lance)))
        .map((a) => a.id);
    return {
      cor,
      escolhidas,
      proprias,
      lacunas: escolhidas.length ? lacunas(cor, minhas, todas) : [],
      // Uma vez só pode ser acaso.
      semResposta: ocorrencias
        .filter((o) => o.tipo === 'rival' && o.vezes > 1)
        .map((o) => ({ ...o, aberturas: quemResponde(o) })),
      saidas: ocorrencias.filter((o) => o.tipo === 'eu'),
      faltam: minhas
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
