import type { BlocoDoLivro, SecaoDoLivro } from '@xadrez/content';
import type { MeuLivro } from '../../dados/banco.ts';

export type Parte = {
  titulo: string;
  detalhe?: string;
  blocos: { t: 'titulo' | 'p'; texto: string; pagina: number }[];
};

/** Os sinais do formato do leitor não podem vir do arquivo. */
export const semSinais = (texto: string) =>
  texto
    .replace(/\[\[|\]\]/g, ' ')
    .replace(/[*^]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** Partes de texto viram seções. Sem lances ligados: o tabuleiro não aparece. */
export function montarTexto(partes: Parte[]): MeuLivro['conteudo'] {
  const blocos: BlocoDoLivro[] = [];
  const secoes: SecaoDoLivro[] = [];
  for (const parte of partes) {
    const deles = parte.blocos.flatMap(({ t, texto, pagina }): BlocoDoLivro[] => {
      const pt = semSinais(texto);
      return pt ? [{ t, pt, en: '', pagina }] : [];
    });
    if (!deles.length) continue;
    secoes.push({
      id: String(secoes.length + 1),
      titulo: semSinais(parte.titulo) || `Parte ${secoes.length + 1}`,
      capitulo: '',
      de: blocos.length,
      ate: blocos.length + deles.length,
    });
    blocos.push(...deles);
  }
  return { secoes, arvores: [], blocos };
}
