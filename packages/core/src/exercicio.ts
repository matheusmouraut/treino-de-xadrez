import type { Color } from 'chessops/types';
import { type Habilidade, HABILIDADES } from './mapa.ts';
import { Partida } from './partida.ts';

/**
 * Uma sequência para achar no tabuleiro. Serve para tática, erro de partida e linha de abertura:
 * a pessoa joga os lances de `cor`, e o app responde pelos outros.
 */
export type Exercicio = {
  id: string;
  fen: string;
  lances: string[];
  cor: Color;
  temas: string[];
  rating: number | null;
  titulo?: string;
  /** Aparece depois de resolver. */
  explicacao?: string;
  /** Outra partida deste aparelho, para abrir a revisão. */
  origem?: { partidaId: string; lance: number };
  /** Vale outro lance bom, conferido pelo motor, e não só o da resposta. */
  aceitaOutro?: boolean;
};

export const TEMAS: Record<string, string> = {
  'mate-em-1': 'Mate em 1',
  'mate-em-varios': 'Mate em 2 ou mais',
  garfo: 'Garfo',
  linha: 'Cravada e espeto',
  descoberto: 'Ataque descoberto',
  presa: 'Peça sem saída',
  'peca-de-graca': 'Peça sem defesa',
  'ultima-fileira': 'Mate na última fileira',
  'mate-abafado': 'Mate abafado',
  'ataque-f7': 'Ataque a f7 e f2',
  defesa: 'Defesa',
  'posicao-calma': 'Nada para ganhar',
  promocao: 'Promoção',
  'final-de-peoes': 'Finais de peões',
  'final-com-pecas': 'Finais com peças',
};

/** Só os temas que o mapa acompanha. */
export const habilidadesDe = (temas: readonly string[]): Habilidade[] =>
  temas.filter((t): t is Habilidade => t in HABILIDADES);

/** Uma linha do arquivo de exercícios: id, FEN, lances, rating e temas, separados por tabulação. */
export function lerExercicio(linha: string): Exercicio | null {
  const [id, fen, lances, rating, temas] = linha.split('\t');
  if (!id || !fen || !lances) return null;
  // O primeiro lance é do adversário: a pessoa joga com o outro lado.
  return {
    id: `lichess-${id}`,
    fen,
    lances: lances.split(' '),
    cor: fen.split(' ')[1] === 'w' ? 'black' : 'white',
    temas: temas?.split(',') ?? [],
    rating: Number(rating),
  };
}

/** Quantos lances a pessoa precisa achar. */
export function lancesDaPessoa({ fen, lances, cor }: Exercicio): number {
  const comeca = fen.split(' ')[1] === (cor === 'white' ? 'w' : 'b');
  return comeca ? Math.ceil(lances.length / 2) : Math.floor(lances.length / 2);
}

/** O lance serve? O da resposta, ou qualquer xeque-mate. */
export function serve(antes: Partida, jogado: string, esperado: string): boolean {
  const depois = antes.jogar(jogado);
  return depois.lances.at(-1)?.uci === antes.jogar(esperado).lances.at(-1)?.uci
    ? true
    : depois.posicao.isCheckmate();
}
