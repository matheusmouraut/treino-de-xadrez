import type { Estilo, Fase } from '@xadrez/core';
import type { Abertura } from './aberturas.ts';
import { MESTRES } from './mestres.ts';

export type Personagem = {
  id: string;
  nome: string;
  /** Ratings em que o personagem pode ser escolhido. */
  faixa: readonly [min: number, max: number];
  jeito: string;
  pontoFraco?: string;
  /** Só nos mestres: quem foi, em uma frase. */
  quem?: string;
  /** Só nos mestres: arquivo em `retratos/`. */
  retrato?: string;
  estilo: Estilo;
  /** Ajuste de força por fase, em pontos de rating. Só vale até o teto do Maia. */
  fases?: Partial<Record<Fase, number>>;
  brancas: readonly Abertura[];
  pretas: readonly Abertura[];
  azulejo: 'rei' | 'dama' | 'torre' | 'bispo' | 'cavalo' | 'peao';
};

const estilo = (ataque: number, trocas: number, peoes: number): Estilo => ({
  ataque,
  trocas,
  peoes,
});

/**
 * Personagens inventados para este app. O estilo e o ponto fraco têm efeito real na escolha dos
 * lances. Acima de 2200 joga o Stockfish limitado, e só o repertório muda.
 */
export const PERSONAGENS: readonly Personagem[] = [
  {
    id: 'tico',
    nome: 'Tico',
    faixa: [400, 900],
    jeito: 'Corre para o seu rei antes de desenvolver.',
    pontoFraco: 'Esquece as próprias peças.',
    estilo: estilo(0.8, 0, 0),
    brancas: ['italiana', 'gambito-do-rei'],
    pretas: ['escandinava', 'dois-cavalos'],
    azulejo: 'cavalo',
  },
  {
    id: 'celeste',
    nome: 'Celeste',
    faixa: [400, 1000],
    jeito: 'Troca tudo o que pode.',
    pontoFraco: 'Chega ao final sem saber o que fazer.',
    estilo: estilo(0, 0.9, 0),
    fases: { final: -150 },
    brancas: ['quatro', 'londres'],
    pretas: ['aberto-solido', 'recusado'],
    azulejo: 'dama',
  },
  {
    id: 'bento',
    nome: 'Bento',
    faixa: [400, 1000],
    jeito: 'Avança peões sem parar.',
    pontoFraco: 'Deixa casas fracas em volta do rei.',
    estilo: estilo(0, 0, 0.7),
    brancas: ['londres', 'colle'],
    pretas: ['francesa', 'holandesa'],
    azulejo: 'peao',
  },
  {
    id: 'nair',
    nome: 'Nair',
    faixa: [500, 1200],
    jeito: 'Joga com calma e protege tudo.',
    pontoFraco: 'Demora a atacar.',
    estilo: estilo(-0.6, 0, 0),
    brancas: ['londres', 'colle'],
    pretas: ['caro', 'eslava'],
    azulejo: 'torre',
  },
  {
    id: 'juca',
    nome: 'Juca',
    faixa: [600, 1300],
    jeito: 'Arma ciladas logo na abertura.',
    pontoFraco: 'Se a cilada falha, fica pior.',
    estilo: estilo(0.5, -0.3, 0),
    fases: { abertura: 150, meio: -100 },
    brancas: ['evans', 'dinamarquesa', 'morra'],
    pretas: ['budapeste', 'albin', 'dois-cavalos'],
    azulejo: 'bispo',
  },
  {
    id: 'iara',
    nome: 'Iara',
    faixa: [700, 1400],
    jeito: 'Prefere finais e chega neles rápido.',
    pontoFraco: 'Sofre na abertura.',
    estilo: estilo(0, 0.7, 0),
    fases: { abertura: -150, final: 200 },
    brancas: ['escocesa', 'contra-siciliana', 'contra-francesa', 'contra-caro'],
    pretas: ['petrov', 'recusado'],
    azulejo: 'rei',
  },
  {
    id: 'otavio',
    nome: 'Otávio',
    faixa: [800, 1500],
    jeito: 'Conhece bem a abertura.',
    pontoFraco: 'Perde o rumo quando ela acaba.',
    estilo: estilo(0, 0, 0),
    fases: { abertura: 250, meio: -100 },
    brancas: ['espanhola', 'contra-siciliana', 'contra-francesa', 'contra-caro'],
    pretas: ['najdorf', 'india-do-rei'],
    azulejo: 'peao',
  },
  {
    id: 'dalva',
    nome: 'Dalva',
    faixa: [900, 1600],
    jeito: 'Sacrifica para abrir o seu roque.',
    pontoFraco: 'Aceita posições perdidas pelo ataque.',
    estilo: estilo(0.8, -0.5, 0),
    brancas: ['viena', 'gambito-do-rei', 'morra'],
    pretas: ['dragao', 'india-do-rei'],
    azulejo: 'cavalo',
  },
  {
    id: 'raul',
    nome: 'Raul',
    faixa: [1000, 1700],
    jeito: 'Espera o seu erro atrás de uma muralha.',
    pontoFraco: 'Cede espaço demais.',
    estilo: estilo(-0.7, 0.2, 0),
    brancas: ['colle', 'londres'],
    pretas: ['caro', 'recusado'],
    azulejo: 'torre',
  },
  {
    id: 'zuleica',
    nome: 'Zuleica',
    faixa: [1100, 1800],
    jeito: 'Ganha espaço com peões e aperta aos poucos.',
    pontoFraco: 'Os peões avançados viram alvo.',
    estilo: estilo(0, -0.4, 0.6),
    brancas: ['inglesa', 'gambito-da-dama', 'contra-indias'],
    pretas: ['francesa', 'holandesa'],
    azulejo: 'bispo',
  },
  {
    id: 'milton',
    nome: 'Milton',
    faixa: [1200, 1900],
    jeito: 'Simplifica e vence no detalhe.',
    pontoFraco: 'Evita complicação mesmo quando deveria aceitar.',
    estilo: estilo(-0.4, 0.8, 0),
    fases: { final: 200, meio: -50 },
    brancas: ['escocesa', 'gambito-da-dama', 'contra-indias'],
    pretas: ['petrov', 'eslava'],
    azulejo: 'rei',
  },
  {
    id: 'yasmin',
    nome: 'Yasmin',
    faixa: [1200, 2000],
    jeito: 'Procura posições abertas e cheias de tática.',
    pontoFraco: 'Joga mal quando o centro fecha.',
    estilo: estilo(0.6, 0, -0.4),
    brancas: ['evans', 'contra-siciliana', 'viena'],
    pretas: ['najdorf', 'budapeste'],
    azulejo: 'cavalo',
  },
  {
    id: 'severino',
    nome: 'Severino',
    faixa: [1300, 2000],
    jeito: 'Repete o mesmo sistema há anos.',
    pontoFraco: 'Estranha posições fora dele.',
    estilo: estilo(0, 0, 0),
    fases: { abertura: 200, final: -100 },
    brancas: ['londres'],
    pretas: ['caro', 'eslava'],
    azulejo: 'torre',
  },
  {
    id: 'cassia',
    nome: 'Cássia',
    faixa: [1400, 2100],
    jeito: 'Melhora uma peça por vez.',
    pontoFraco: 'Demora a decidir quando há tática.',
    estilo: estilo(-0.5, -0.2, 0),
    brancas: ['reti', 'catalã', 'inglesa'],
    pretas: ['nimzo', 'aberto-solido'],
    azulejo: 'bispo',
  },
  {
    id: 'ivo',
    nome: 'Ivo',
    faixa: [1500, 2200],
    jeito: 'Lança os peões contra o seu rei.',
    pontoFraco: 'O rei dele também fica aberto.',
    estilo: estilo(0.5, -0.4, 0.4),
    brancas: ['viena', 'contra-siciliana', 'contra-francesa', 'contra-caro'],
    pretas: ['dragao', 'holandesa'],
    azulejo: 'peao',
  },
  {
    id: 'lourdes',
    nome: 'Lourdes',
    faixa: [1600, 2200],
    jeito: 'Leva a partida para finais de torre.',
    pontoFraco: 'Entra no final cedo demais.',
    estilo: estilo(-0.2, 0.6, 0),
    fases: { final: 200, abertura: -100 },
    brancas: ['espanhola', 'gambito-da-dama', 'contra-indias'],
    pretas: ['petrov', 'recusado'],
    azulejo: 'rei',
  },
  {
    id: 'anselmo',
    nome: 'Anselmo',
    faixa: [1700, 2200],
    jeito: 'Muda de abertura toda partida.',
    pontoFraco: 'Conhece todas pela metade.',
    estilo: estilo(0, 0, 0),
    fases: { abertura: -100, meio: 50 },
    brancas: ['italiana', 'escocesa', 'inglesa', 'reti', 'gambito-da-dama', 'londres'],
    pretas: ['najdorf', 'francesa', 'caro', 'nimzo', 'india-do-rei', 'eslava'],
    azulejo: 'dama',
  },
  {
    id: 'noemia',
    nome: 'Noêmia',
    faixa: [1800, 2200],
    jeito: 'Só ataca quando a posição pede.',
    pontoFraco: 'Gasta o melhor plano na defesa.',
    estilo: estilo(0.2, 0, 0),
    brancas: ['espanhola', 'contra-siciliana', 'gambito-da-dama', 'contra-indias'],
    pretas: ['aberto-solido', 'nimzo'],
    azulejo: 'torre',
  },
  {
    id: 'heitor',
    nome: 'Heitor',
    faixa: [2300, 2500],
    jeito: 'Entra em posições abertas desde o começo.',
    pontoFraco: 'O limite de força do motor o faz errar de vez em quando.',
    estilo: estilo(0, 0, 0),
    brancas: ['escocesa', 'contra-siciliana', 'contra-francesa', 'contra-caro'],
    pretas: ['najdorf', 'india-do-rei'],
    azulejo: 'cavalo',
  },
  {
    id: 'marta',
    nome: 'Marta',
    faixa: [2300, 2600],
    jeito: 'Fecha o centro e manobra.',
    pontoFraco: 'O limite de força do motor a faz errar de vez em quando.',
    estilo: estilo(0, 0, 0),
    brancas: ['inglesa', 'catalã'],
    pretas: ['francesa', 'nimzo'],
    azulejo: 'bispo',
  },
  {
    id: 'teodoro',
    nome: 'Teodoro',
    faixa: [2300, 2800],
    jeito: 'Joga linhas clássicas, sem pressa.',
    pontoFraco: 'O limite de força do motor o faz errar de vez em quando.',
    estilo: estilo(0, 0, 0),
    brancas: ['espanhola', 'gambito-da-dama', 'contra-indias'],
    pretas: ['aberto-solido', 'recusado'],
    azulejo: 'rei',
  },
  {
    id: 'luzia',
    nome: 'Luzia',
    faixa: [2500, 2800],
    jeito: 'Aceita gambitos e cobra caro.',
    pontoFraco: 'Quase nenhum. Procure posições fechadas.',
    estilo: estilo(0, 0, 0),
    brancas: ['evans', 'contra-siciliana', 'gambito-da-dama'],
    pretas: ['dragao', 'eslava'],
    azulejo: 'dama',
  },
  {
    id: 'estevao',
    nome: 'Estêvão',
    faixa: [2600, 2800],
    jeito: 'Pressiona pela ala da dama.',
    pontoFraco: 'Quase nenhum. Procure repetir a posição.',
    estilo: estilo(0, 0, 0),
    brancas: ['catalã', 'reti'],
    pretas: ['caro', 'nimzo'],
    azulejo: 'peao',
  },
  {
    id: 'aurora',
    nome: 'Aurora',
    faixa: [2700, 2800],
    jeito: 'Joga qualquer posição.',
    pontoFraco: 'Quase nenhum. Procure simplificar cedo.',
    estilo: estilo(0, 0, 0),
    brancas: ['italiana', 'reti', 'inglesa', 'gambito-da-dama'],
    pretas: ['petrov', 'najdorf', 'nimzo'],
    azulejo: 'torre',
  },
];

export const personagensPara = (rating: number): Personagem[] =>
  [...MESTRES, ...PERSONAGENS].filter(({ faixa: [min, max] }) => rating >= min && rating <= max);

export const personagemPorId = (id: string): Personagem | undefined =>
  [...MESTRES, ...PERSONAGENS].find((p) => p.id === id);
