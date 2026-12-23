import { NEUTRO } from '@xadrez/core';
import type { Personagem } from './personagens.ts';

const TODAS = [400, 2800] as const;
const mestre = (m: Omit<Personagem, 'faixa' | 'azulejo' | 'retrato' | 'estilo'>): Personagem => ({
  ...m,
  // Sem ajuste: a medida em `docs/mestres.md` mostrou que ele não aproxima o bot do mestre.
  estilo: NEUTRO,
  faixa: TODAS,
  azulejo: 'rei',
  retrato: m.id,
});

/**
 * Adversários com as aberturas de grandes jogadores, na força que a pessoa escolher. As aberturas seguem a
 * frequência das partidas de cada um. Depois delas, o bot joga como alguém da força escolhida. Não são as pessoas, não têm
 * ligação com elas e nunca dizem nada em nome delas. Fatos conferidos na Wikipédia.
 */
export const MESTRES: readonly Personagem[] = [
  mestre({
    id: 'kasparov',
    nome: 'Kasparov',
    quem: 'Campeão mundial de 1985 a 2000.',
    jeito: 'Iniciativa e ataque com muita preparação.',
    brancas: ['escocesa', 'contra-siciliana', 'gambito-da-dama', 'contra-indias'],
    pretas: ['najdorf', 'india-do-rei'],
  }),
  mestre({
    id: 'karpov',
    nome: 'Karpov',
    quem: 'Campeão mundial de 1975 a 1985.',
    jeito: 'Tira as opções do adversário, uma por vez.',
    brancas: ['espanhola', 'contra-siciliana', 'gambito-da-dama', 'contra-indias'],
    pretas: ['caro', 'nimzo'],
  }),
  mestre({
    id: 'fischer',
    nome: 'Fischer',
    quem: 'Campeão mundial de 1972 a 1975.',
    jeito: 'Lances claros e luta até o fim.',
    brancas: ['espanhola', 'contra-siciliana', 'contra-francesa', 'contra-caro'],
    pretas: ['najdorf', 'india-do-rei'],
  }),
  mestre({
    id: 'tal',
    nome: 'Tal',
    quem: 'Campeão mundial de 1960 a 1961.',
    jeito: 'Sacrifica para complicar a partida.',
    brancas: ['espanhola', 'contra-siciliana', 'contra-francesa', 'contra-caro'],
    pretas: ['najdorf', 'nimzo'],
  }),
  mestre({
    id: 'capablanca',
    nome: 'Capablanca',
    quem: 'Cubano, campeão mundial de 1921 a 1927.',
    jeito: 'Simplifica e ganha no final.',
    brancas: ['espanhola', 'gambito-da-dama', 'contra-indias'],
    pretas: ['aberto-solido', 'recusado'],
  }),
  mestre({
    id: 'polgar',
    nome: 'Judit Polgár',
    quem: 'Húngara, a mulher de maior rating da história.',
    jeito: 'Ataque direto ao rei.',
    brancas: ['espanhola', 'contra-siciliana', 'contra-francesa', 'contra-caro'],
    pretas: ['najdorf', 'india-do-rei'],
  }),
  mestre({
    id: 'mecking',
    nome: 'Mequinho',
    quem: 'Henrique Mecking, o primeiro grande mestre brasileiro.',
    jeito: 'Pressão constante e poucos erros.',
    brancas: ['espanhola', 'contra-siciliana', 'gambito-da-dama'],
    pretas: ['najdorf', 'recusado'],
  }),
  mestre({
    id: 'alekhine',
    nome: 'Alekhine',
    quem: 'Campeão mundial de 1927 a 1935 e de 1937 a 1946.',
    jeito: 'Prepara o ataque e só depois combina.',
    brancas: ['espanhola', 'contra-francesa', 'gambito-da-dama', 'contra-indias'],
    pretas: ['francesa', 'recusado'],
  }),
  mestre({
    id: 'petrosian',
    nome: 'Petrosian',
    quem: 'Campeão mundial de 1963 a 1969.',
    jeito: 'Evita o seu ataque antes de ele começar.',
    brancas: ['gambito-da-dama', 'contra-indias', 'reti'],
    pretas: ['francesa', 'caro', 'recusado'],
  }),
  mestre({
    id: 'spassky',
    nome: 'Spassky',
    quem: 'Campeão mundial de 1969 a 1972.',
    jeito: 'Joga qualquer tipo de posição, com gosto pela iniciativa.',
    brancas: ['gambito-do-rei', 'espanhola', 'contra-siciliana'],
    pretas: ['aberto-solido', 'recusado'],
  }),
  mestre({
    id: 'botvinnik',
    nome: 'Botvinnik',
    quem: 'Campeão mundial três vezes, entre 1948 e 1963.',
    jeito: 'Plano longo e centro firme.',
    brancas: ['inglesa', 'gambito-da-dama', 'contra-indias'],
    pretas: ['francesa', 'nimzo', 'eslava'],
  }),
  mestre({
    id: 'menchik',
    nome: 'Vera Menchik',
    quem: 'Primeira campeã mundial, de 1927 a 1944.',
    jeito: 'Estrutura sólida e paciência.',
    brancas: ['gambito-da-dama', 'colle'],
    pretas: ['francesa', 'recusado'],
  }),
  mestre({
    id: 'nimzowitsch',
    nome: 'Nimzowitsch',
    quem: 'Autor do livro Meu Sistema, de 1925.',
    jeito: 'Trava os seus peões antes de atacar.',
    brancas: ['contra-francesa', 'contra-siciliana', 'contra-caro', 'inglesa'],
    pretas: ['nimzo', 'francesa'],
  }),
  mestre({
    id: 'lasker',
    nome: 'Lasker',
    quem: 'Campeão mundial de 1894 a 1921, o reinado mais longo.',
    jeito: 'Luta em posições difíceis e vence no fim.',
    brancas: ['espanhola', 'gambito-da-dama', 'contra-indias'],
    pretas: ['aberto-solido', 'recusado'],
  }),
  mestre({
    id: 'steinitz',
    nome: 'Steinitz',
    quem: 'Primeiro campeão mundial, de 1886 a 1894.',
    jeito: 'Junta pequenas vantagens antes de atacar.',
    brancas: ['viena', 'contra-francesa', 'contra-siciliana', 'gambito-da-dama'],
    pretas: ['aberto-solido', 'recusado'],
  }),
  mestre({
    id: 'morphy',
    nome: 'Morphy',
    quem: 'Americano, o melhor do mundo por volta de 1858.',
    jeito: 'Desenvolve rápido e ataca o rei no centro.',
    brancas: ['evans', 'gambito-do-rei', 'italiana'],
    pretas: ['aberto-solido', 'dois-cavalos'],
  }),
];
