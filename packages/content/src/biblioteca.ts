import indice from './livros/indice.json' with { type: 'json' };
import { type Cor, paraPortugues, Partida } from '@xadrez/core';
import type { FichaDoLivro, Livro, Ramo, SecaoDoLivro } from './livros.ts';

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

/** O que o tabuleiro mostra em um ponto do livro. */
export type Quadro = {
  fen: string;
  vez: Cor;
  xeque: boolean;
  /** Os três faltam na posição inicial. */
  uci?: string;
  san?: string;
  /** "12." ou "12...", como o livro numera. */
  numero?: string;
};

/** Monta as posições de um ramo conforme são pedidas. `-1` é a inicial. */
export function quadrosDo({ fen, nos }: Ramo): (no: number) => Quadro {
  const partidas = new Map<number, Partida>([[-1, Partida.nova(fen)]]);
  const partidaEm = (no: number): Partida => {
    const pronta = partidas.get(no);
    if (pronta) return pronta;
    const [pai, uci] = nos[no] ?? [-1, ''];
    const de = partidaEm(pai);
    let nova: Partida;
    if (uci === '--') {
      // A vez passa para mostrar o que um lado ameaça.
      const outra = de.posicao.clone();
      outra.turn = outra.turn === 'white' ? 'black' : 'white';
      outra.epSquare = undefined;
      nova = Partida.daPosicao(outra);
    } else nova = de.jogar(uci);
    partidas.set(no, nova);
    return nova;
  };
  return (no) => {
    const partida = partidaEm(no);
    const { posicao, vez } = partida;
    const [, uci, san] = nos[no] ?? [];
    return {
      fen: partida.fen,
      vez,
      xeque: posicao.isCheck(),
      ...(uci && uci !== '--' && san
        ? {
            uci,
            san,
            numero: vez === 'black' ? `${posicao.fullmoves}.` : `${posicao.fullmoves - 1}...`,
          }
        : {}),
    };
  };
}

/** Texto sem as marcas de lance, para buscar e para citar. Os lances saem em português. */
export const semMarcas = (texto: string, lance: (no: number) => string) =>
  texto
    .replace(/\[\[(\d+)(?:\|[^\]]*)?\]\]/g, (_, no: string) => paraPortugues(lance(Number(no))))
    .replace(/\[\[~\|([^\]]*)\]\]/g, (_, san: string) => paraPortugues(san))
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
export function trechosDoLivro(
  { secoes, arvores, blocos }: Pick<Livro, 'secoes' | 'arvores' | 'blocos'>,
  livro: string,
): TrechoDoLivro[] {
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
          id: `${livro}/${s.id}/${t.bloco}`,
          titulo: s.titulo,
          grupo: `${livro}/${s.id}`,
          capitulo: s.capitulo,
          livro,
          secao: s.id,
        }));
    });
}
