import { AULAS, EXEMPLOS_DE_PLANO, FINAIS, PADROES_DE_MATE, TEORIA } from '@xadrez/content';
import { type Cor, FEN_INICIAL, Partida, PLANOS, TEMAS } from '@xadrez/core';

/** Um verbete. Sai das aulas do app: nada é escrito duas vezes. */
export type Conceito = {
  id: string;
  nome: string;
  tipo: 'Teoria' | 'Tática' | 'Mate' | 'Meio-jogo' | 'Final';
  definicao: string;
  /** Tudo que a busca pode achar. */
  texto: string;
  /** Falta nos mates e nas táticas, que têm exemplos na própria aula. */
  exemplo?: { fen: string; cor: Cor };
  aula: string;
  treino?: { href: string; nome: string };
  /** O que procurar nos livros. */
  procurar: string;
};

const daTeoria = TEORIA.map((a): Conceito => {
  const fen = a.passos.find((p) => p.fen)?.fen;
  return {
    id: `teoria-${a.id}`,
    nome: a.nome,
    tipo: 'Teoria',
    definicao: a.resumo,
    texto: [a.resumo, ...a.guardar, ...a.passos.map((p) => p.texto)].join(' '),
    ...(fen && { exemplo: { fen, cor: a.cor } }),
    aula: `#/licao/teoria/${a.id}`,
    procurar: a.nome,
  };
});
const dosTemas = Object.entries(AULAS).map(([id, a]): Conceito => ({
  id: `tema-${id}`,
  nome: TEMAS[id] ?? id,
  tipo: 'Tática',
  definicao: a.oque,
  texto: [a.oque, ...a.achar, a.cuidado].join(' '),
  aula: `#/licao/tema/${id}`,
  treino: { href: `#/treinar/${id}`, nome: 'Treinar este tema' },
  procurar: TEMAS[id] ?? id,
}));
const dosMates = PADROES_DE_MATE.map((p): Conceito => ({
  id: `mate-${p.id}`,
  nome: `Mate: ${p.nome}`,
  tipo: 'Mate',
  definicao: p.ideia,
  texto: `${p.ideia} ${p.quando}`,
  aula: `#/licao/padrao/${p.id}`,
  treino: { href: `#/treinar/padrao-${p.id}`, nome: 'Treinar este mate' },
  procurar: `mate ${p.ideia}`,
}));
const dosFinais = FINAIS.map((f): Conceito => ({
  id: `final-${f.id}`,
  nome: f.nome,
  tipo: 'Final',
  definicao: f.ideia[0] ?? '',
  texto: f.ideia.join(' '),
  exemplo: { fen: f.fen, cor: f.cor },
  aula: `#/licao/final/${f.id}`,
  treino: { href: `#/estudar/final/${f.id}`, nome: 'Jogar contra o Stockfish' },
  procurar: `${f.nome} final`,
}));
const dosPlanos = PLANOS.flatMap((p): Conceito[] => {
  const e = EXEMPLOS_DE_PLANO[p.id];
  if (!e) return [];
  const fen = e.inicio.startsWith('FEN ')
    ? e.inicio.slice(4)
    : e.inicio.split(' ').reduce((q, san) => q.jogarSan(san), Partida.nova()).fen;
  return [
    {
      id: `plano-${p.id}`,
      nome: p.nome,
      tipo: 'Meio-jogo',
      definicao: p.ideia,
      texto: `${p.ideia} ${e.quando} ${e.fim}`,
      exemplo: { fen: fen || FEN_INICIAL, cor: e.cor },
      aula: `#/licao/plano/${p.id}`,
      procurar: p.nome,
    },
  ];
});

export const CONCEITOS: readonly Conceito[] = [
  ...daTeoria,
  ...dosTemas,
  ...dosMates,
  ...dosPlanos,
  ...dosFinais,
].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
