import { type AberturaDaPartida, type LivroDeNomes, reconhecerAbertura } from '@xadrez/content';
import {
  analisarPartida,
  type Avaliacao,
  type Classe,
  comentarLance,
  type Comentario,
  type Cor,
  ehRetomada,
  type LanceAnalisado,
  type Licao,
  licaoPrincipal,
  momentosDecisivos,
  type Partida,
  precisao,
} from '@xadrez/core';

export type Revisao = {
  lances: { lance: LanceAnalisado; comentario: Comentario | null }[];
  abertura: AberturaDaPartida;
  precisoes: Record<Cor, number | null>;
  momentos: number[];
  licao: Licao | null;
};

export function montarRevisao(
  partida: Partida,
  avaliacoes: readonly Avaliacao[],
  cor: Cor,
  livro: LivroDeNomes,
): Revisao {
  const abertura = reconhecerAbertura(partida, livro);
  const analisados = analisarPartida(partida, avaliacoes, abertura.naTeoria);
  const lances = analisados.map((lance, i) => ({
    lance,
    comentario: comentarLance({
      antes: partida.posicoes[i] as Partida['posicao'],
      lance,
      melhor: avaliacoes[i]?.[0]?.lances ?? [],
      resposta: avaliacoes[i + 1]?.[0]?.lances ?? [],
      retoma: ehRetomada(partida, i),
    }),
  }));
  return {
    lances,
    abertura,
    precisoes: { white: precisao(analisados, 'white'), black: precisao(analisados, 'black') },
    momentos: momentosDecisivos(analisados, cor),
    licao: licaoPrincipal(lances.filter((l) => l.lance.cor === cor)),
  };
}

/** Símbolo e palavra: a classe nunca aparece só por cor. */
export const CLASSES: Record<
  Classe,
  { sinal: string; nome: string; tom: 'bom' | 'neutro' | 'ruim' }
> = {
  genial: { sinal: '!!', nome: 'Genial', tom: 'bom' },
  unico: { sinal: '!', nome: 'Único que resolve', tom: 'bom' },
  melhor: { sinal: '★', nome: 'Melhor lance', tom: 'bom' },
  excelente: { sinal: '✓', nome: 'Excelente', tom: 'bom' },
  bom: { sinal: '·', nome: 'Bom', tom: 'neutro' },
  teoria: { sinal: '≡', nome: 'Teoria', tom: 'neutro' },
  impreciso: { sinal: '?!', nome: 'Impreciso', tom: 'neutro' },
  'chance-perdida': { sinal: '×', nome: 'Chance perdida', tom: 'ruim' },
  erro: { sinal: '?', nome: 'Erro', tom: 'ruim' },
  grave: { sinal: '??', nome: 'Erro grave', tom: 'ruim' },
};
/** Na faixa de lances só entra o que pede atenção. */
export const EM_DESTAQUE = new Set<Classe>([
  'genial',
  'unico',
  'impreciso',
  'chance-perdida',
  'erro',
  'grave',
]);
