/** Livros em domínio público. O conteúdo só é carregado quando a pessoa abre um. */

/** Pai (-1 é a posição inicial), lance em UCI (`--` é a vez passada) e em notação algébrica. */
export type NoDoLivro = [pai: number, uci: string, san: string];
export type Ramo = {
  fen: string;
  nos: NoDoLivro[];
  /** Lances que perdem muito, segundo o Stockfish. Boa parte o próprio livro critica. */
  piora?: number[];
};

/**
 * No texto, `[[12]]` é o lance 12 da árvore e `[[~|Nf3]]`, um lance sem posição.
 * Em `en`, `[[12|Kt - B 3]]` guarda como o livro imprimiu.
 */
export type BlocoDoLivro =
  | {
      t: 'titulo' | 'p' | 'lances';
      pagina: number;
      pt: string;
      en: string;
      arvore?: number;
      /** O que a análise moderna diz de diferente. É do app, não do livro. */
      nota?: string;
    }
  | {
      t: 'diagrama';
      pagina: number;
      numero: number;
      fen: string;
      arvore?: number;
      no?: number;
    };

/** Blocos de `de` até antes de `ate`. */
export type SecaoDoLivro = {
  id: string;
  titulo: string;
  detalhe?: string;
  capitulo: string;
  de: number;
  ate: number;
};

export type FichaDoLivro = {
  id: string;
  titulo: string;
  original: string;
  autor: string;
  morte: number;
  tradutor: string;
  edicao: string;
  ano: number;
  origem: string;
  baixado: string;
  brasil: string;
  eua: string;
  nivel: string;
  traducao: string;
};

export type Livro = {
  ficha: FichaDoLivro;
  secoes: SecaoDoLivro[];
  arvores: Ramo[];
  blocos: BlocoDoLivro[];
};
