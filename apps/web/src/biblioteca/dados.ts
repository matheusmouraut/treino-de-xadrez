import { abrirDaEstante, ESTANTE, type Livro } from '@xadrez/content';
import { banco, type Leitura, type Marca } from '../dados/banco.ts';

/** Um livro do app ou um arquivo da pessoa, do jeito que o leitor precisa. */
export type Obra = Pick<Livro, 'secoes' | 'arvores' | 'blocos'> & {
  id: string;
  titulo: string;
  /** Nulo no arquivo da pessoa. */
  autor: string | null;
};

const PROPRIO = 'meu-';
export const ehProprio = (id: string) => id.startsWith(PROPRIO);
export const idProprio = () => `${PROPRIO}${crypto.randomUUID()}`;

/** Nulo quando o livro não existe. */
export async function abrirObra(id: string): Promise<Obra | null> {
  if (ehProprio(id)) {
    const meu = await banco.meusLivros.get(id);
    return meu ? { id, titulo: meu.titulo, autor: null, ...meu.conteudo } : null;
  }
  const livro = await abrirDaEstante(id);
  if (!livro) return null;
  const { secoes, arvores, blocos, ficha } = livro;
  return { id, titulo: ficha.titulo, autor: ficha.autor, secoes, arvores, blocos };
}

export async function abrirTodas(): Promise<Obra[]> {
  const meus = await banco.meusLivros.toArray();
  const ids = [...ESTANTE.map((e) => e.ficha.id), ...meus.map((m) => m.id)];
  return (await Promise.all(ids.map(abrirObra))).filter((o) => o !== null);
}

/** Guarda onde a pessoa está. Com `lida`, a seção também conta como lida. */
export const guardarLeitura = (
  onde: Pick<Leitura, 'livro' | 'secao' | 'bloco'>,
  lida = false,
): Promise<unknown> =>
  banco.transaction('rw', banco.leituras, async () => {
    const lidas = new Set((await banco.leituras.get(onde.livro))?.lidas);
    if (lida) lidas.add(onde.secao);
    await banco.leituras.put({ ...onde, lidas: [...lidas], quando: Date.now() });
  });

export const idDaMarca = (livro: string, bloco: number) => `${livro}/${bloco}`;
export const guardarMarca = (marca: Omit<Marca, 'id' | 'criada'>) =>
  banco.marcas.put({ ...marca, id: idDaMarca(marca.livro, marca.bloco), criada: Date.now() });

export const apagarMeuLivro = (id: string) =>
  banco.transaction('rw', banco.meusLivros, banco.leituras, banco.marcas, async () => {
    await Promise.all([
      banco.meusLivros.delete(id),
      banco.leituras.delete(id),
      banco.marcas.where('livro').equals(id).delete(),
    ]);
  });

export const enderecoDa = (livro: string, secao: string, bloco?: number) =>
  `#/biblioteca/livro/${livro}/${secao}${bloco === undefined ? '' : `/${bloco}`}`;
