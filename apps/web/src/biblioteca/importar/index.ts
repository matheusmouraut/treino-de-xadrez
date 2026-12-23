import type { MeuLivro } from '../../dados/banco.ts';
import { ErroDeArquivo } from './erro.ts';

export { ErroDeArquivo };
export type LivroLido = Pick<MeuLivro, 'titulo' | 'formato' | 'conteudo'>;

const MAXIMO = 80 * 1024 * 1024;
const semExtensao = (nome: string) =>
  nome
    .replace(/\.\w+$/, '')
    .replace(/_/g, ' ')
    .trim();

/** Lê no próprio aparelho. Cada formato só carrega o seu leitor quando é preciso. */
export async function lerArquivo(arquivo: File): Promise<LivroLido> {
  const nome = semExtensao(arquivo.name) || 'Sem nome';
  const extensao = /\.(\w+)$/.exec(arquivo.name)?.[1]?.toLowerCase();
  if (arquivo.size > MAXIMO) throw new ErroDeArquivo('O arquivo passa de 80 MB.');
  switch (extensao) {
    case 'pgn': {
      const { lerPgn } = await import('./pgn.ts');
      return { titulo: nome, formato: 'pgn', conteudo: lerPgn(await arquivo.text()) };
    }
    case 'epub': {
      const { lerEpub } = await import('./epub.ts');
      const { titulo, conteudo } = await lerEpub(new Uint8Array(await arquivo.arrayBuffer()));
      return { titulo: titulo || nome, formato: 'epub', conteudo };
    }
    case 'pdf': {
      const { lerPdf } = await import('./pdf.ts');
      const { titulo, conteudo } = await lerPdf(new Uint8Array(await arquivo.arrayBuffer()));
      return { titulo: titulo || nome, formato: 'pdf', conteudo };
    }
    default:
      throw new ErroDeArquivo('Abro arquivos PGN, EPUB e PDF.');
  }
}
