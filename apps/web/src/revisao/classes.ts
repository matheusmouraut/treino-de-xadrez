import type { Classe } from '@xadrez/core';

/** Símbolo e palavra: a classe nunca aparece só por cor. As cores são valores do tema. */
export const CLASSES: Record<Classe, { sinal: string; nome: string }> = {
  genial: { sinal: '!!', nome: 'Genial' },
  unico: { sinal: '!', nome: 'Único que resolve' },
  melhor: { sinal: '★', nome: 'Melhor lance' },
  excelente: { sinal: '✓', nome: 'Excelente' },
  bom: { sinal: '●', nome: 'Bom' },
  teoria: { sinal: '≡', nome: 'Teoria' },
  impreciso: { sinal: '?!', nome: 'Impreciso' },
  'chance-perdida': { sinal: '×', nome: 'Chance perdida' },
  erro: { sinal: '?', nome: 'Erro' },
  grave: { sinal: '??', nome: 'Erro grave' },
};
export const ORDEM = Object.keys(CLASSES) as Classe[];

/** Na faixa de lances e no gráfico só entra o que pede atenção. */
const EM_DESTAQUE = new Set<Classe>([
  'genial',
  'unico',
  'impreciso',
  'chance-perdida',
  'erro',
  'grave',
]);
export const emDestaque = (classe: Classe | undefined) =>
  classe && EM_DESTAQUE.has(classe) ? classe : null;
