import indice from './livros/indice.json' with { type: 'json' };
import type { FichaDoLivro, Livro, SecaoDoLivro } from './livros.ts';

export type LivroDaEstante = { ficha: FichaDoLivro; secoes: SecaoDoLivro[] };
/** O catálogo fica no app. O texto de cada livro só vem quando a pessoa abre. */
export const ESTANTE = indice as LivroDaEstante[];

const CARREGAR: Record<string, () => Promise<{ default: unknown }>> = {
  'chess-fundamentals': () => import('./livros/chess-fundamentals.json'),
};
const abertos = new Map<string, Promise<Livro>>();

export function abrirDaEstante(id: string): Promise<Livro> | null {
  const carregar = CARREGAR[id];
  if (!carregar) return null;
  const antes = abertos.get(id);
  if (antes) return antes;
  const agora = carregar().then((m) => m.default as Livro);
  // Falhou, por exemplo sem internet: a próxima tentativa começa de novo.
  agora.catch(() => abertos.delete(id));
  abertos.set(id, agora);
  return agora;
}

/** Texto sem as marcas de lance, para buscar e para citar. */
export const semMarcas = (texto: string, lance: (no: number) => string) =>
  texto
    .replace(/\[\[(\d+)(?:\|[^\]]*)?\]\]/g, (_, no: string) => lance(Number(no)))
    .replace(/\[\[~\|([^\]]*)\]\]/g, '$1')
    .replace(/[*]|\^\d+\^/g, '');

export type TrechoDoLivro = {
  id: string;
  titulo: string;
  texto: string;
  grupo: string;
  capitulo: string;
  livro: string;
  secao: string;
  bloco: number;
  pagina: number;
};

/** Menor que isto é só ligação entre lances. */
const MINIMO = 90;

/** Parágrafos que se sustentam sozinhos, cada um com o lugar de onde saiu. */
export function trechosDoLivro({ ficha, secoes, arvores, blocos }: Livro): TrechoDoLivro[] {
  return secoes
    .filter((s) => s.id !== 'notas')
    .flatMap((s) => {
      const textos = blocos.slice(s.de, s.ate).flatMap((b, i) => {
        if (b.t !== 'p') return [];
        const nos = arvores[b.arvore ?? -1]?.nos ?? [];
        const texto = semMarcas(b.pt, (no) => nos[no]?.[2] ?? '');
        return [{ texto, bloco: s.de + i, pagina: b.pagina }];
      });
      return textos
        .filter((t) => t.texto.length >= MINIMO)
        .map((t) => ({
          ...t,
          id: `${ficha.id}/${s.id}/${t.bloco}`,
          titulo: s.titulo,
          grupo: `${ficha.id}/${s.id}`,
          capitulo: s.capitulo,
          livro: ficha.id,
          secao: s.id,
        }));
    });
}
