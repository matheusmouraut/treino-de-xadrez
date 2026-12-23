import type { BlocoDoLivro, Ramo, SecaoDoLivro } from '@xadrez/content';
import { lerPgnComentado } from '@xadrez/core';
import type { MeuLivro } from '../../dados/banco.ts';
import { ErroDeArquivo } from './erro.ts';

const MAXIMO = 3000;

/** Cada partida vira uma seção, com a árvore inteira ligada ao tabuleiro. */
export function lerPgn(texto: string): MeuLivro['conteudo'] {
  const partidas = lerPgnComentado(texto);
  if (!partidas.length) throw new ErroDeArquivo('Não achei partida de xadrez nesse arquivo.');
  if (partidas.length > MAXIMO) {
    throw new ErroDeArquivo(`O arquivo tem ${partidas.length} partidas. Divida em até ${MAXIMO}.`);
  }
  const arvores: Ramo[] = [];
  const blocos: BlocoDoLivro[] = [];
  const secoes = partidas.map((p, i): SecaoDoLivro => {
    const de = blocos.length;
    arvores.push({ fen: p.fen, nos: p.nos });
    // O diagrama abre a seção na posição inicial.
    blocos.push({ t: 'diagrama', pagina: i + 1, numero: i + 1, fen: p.fen, arvore: i, no: -1 });
    blocos.push(...p.blocos.map((b): BlocoDoLivro => ({ ...b, en: '', pagina: i + 1, arvore: i })));
    return {
      id: String(i + 1),
      titulo: `${i + 1}. ${p.titulo}`,
      ...(p.detalhe && { detalhe: p.detalhe }),
      capitulo: '',
      de,
      ate: blocos.length,
    };
  });
  return { secoes, arvores, blocos };
}
