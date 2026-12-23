import type { Habilidade } from '@xadrez/core';

/**
 * O caminho de estudo de cada habilidade: entender, praticar e usar. Só aponta para o que existe
 * no app, e só para passos que o app consegue saber se foram feitos.
 */
export type PassoDeTrilha =
  | { tipo: 'teoria'; id: string }
  /** Exercícios do tema, com a explicação antes. */
  | { tipo: 'treino'; id: Habilidade }
  | { tipo: 'final'; id: string }
  /** Partida comentada. */
  | { tipo: 'partida'; id: string }
  | { tipo: 'jogo'; dica: string };
export type Trilha = { ideia: string; passos: PassoDeTrilha[] };

const teoria = (id: string): PassoDeTrilha => ({ tipo: 'teoria', id });
const treino = (id: Habilidade): PassoDeTrilha => ({ tipo: 'treino', id });
const final = (id: string): PassoDeTrilha => ({ tipo: 'final', id });
const partida = (id: string): PassoDeTrilha => ({ tipo: 'partida', id });
const jogo = (dica: string): PassoDeTrilha => ({ tipo: 'jogo', dica });

export const TRILHAS: Record<Habilidade, Trilha> = {
  'conferir-casa': {
    ideia: 'Antes de soltar a peça, veja quem ataca a casa de chegada.',
    passos: [
      teoria('contar'),
      teoria('como-pensar'),
      treino('posicao-calma'),
      jogo('Em cada lance, pergunte: alguém toma esta peça na casa nova?'),
    ],
  },
  'proteger-pecas': {
    ideia: 'Quando uma peça sua é atacada, há mais saídas do que fugir.',
    passos: [
      teoria('contar'),
      teoria('valor-das-pecas'),
      treino('posicao-calma'),
      jogo('Depois de cada lance do rival, procure o que ele passou a atacar.'),
    ],
  },
  'ver-ameaca': {
    ideia: 'Descubra o que o adversário quer antes de pensar no seu lance.',
    passos: [
      teoria('como-pensar'),
      teoria('rei-seguro'),
      treino('posicao-calma'),
      jogo('Em cada lance do rival, diga para você mesmo o que ele ameaça.'),
    ],
  },
  'peca-de-graca': {
    ideia: 'Peça sem defesa é o ganho mais comum que existe. É só olhar.',
    passos: [
      teoria('contar'),
      treino('peca-de-graca'),
      jogo('Em cada posição, procure as peças do rival que ninguém defende.'),
    ],
  },
  'mate-em-1': {
    ideia: 'Olhe todos os xeques. Um deles pode acabar com a partida.',
    passos: [
      treino('mate-em-1'),
      final('mate-dama'),
      jogo('Quando o rei do rival tiver poucas casas, confira todos os xeques.'),
    ],
  },
  garfo: {
    ideia: 'Um lance, dois alvos. O adversário só salva um.',
    passos: [
      treino('garfo'),
      teoria('posto-avancado'),
      jogo('Procure duas peças soltas do rival que uma peça sua alcance de uma vez.'),
    ],
  },
  linha: {
    ideia: 'Duas peças na mesma linha são um convite para torre, bispo e dama.',
    passos: [
      treino('linha'),
      teoria('colunas-abertas'),
      partida('opera'),
      jogo('Repare em peças do rival alinhadas com o rei ou a dama.'),
    ],
  },
  descoberto: {
    ideia: 'A peça da frente sai com ameaça, e a de trás ataca também.',
    passos: [
      treino('descoberto'),
      partida('evergreen'),
      jogo('Procure uma peça sua na frente de outra sua, apontada para um alvo.'),
    ],
  },
  presa: {
    ideia: 'Peça sem casa para fugir cai, mesmo que valha muito.',
    passos: [
      treino('presa'),
      teoria('bispo-bom-e-ruim'),
      jogo('Conte as casas livres das peças do rival que entraram no seu campo.'),
    ],
  },
  'mate-em-varios': {
    ideia: 'Xeque, resposta, xeque. Calcule até o fim antes de começar.',
    passos: [
      treino('mate-em-varios'),
      teoria('ataque-ao-rei'),
      partida('lasker-bauer'),
      jogo('Com ataque, calcule cada resposta do rei antes de entregar algo.'),
    ],
  },
  'prever-golpe': {
    ideia: 'Um lance bom também precisa resistir à melhor resposta.',
    passos: [
      teoria('como-pensar'),
      treino('posicao-calma'),
      jogo('Antes de jogar, procure o melhor xeque e a melhor captura do rival.'),
    ],
  },
  'sair-da-abertura': {
    ideia: 'Centro, peças fora e rei seguro. Isso resolve a maioria das aberturas.',
    passos: [
      teoria('centro'),
      teoria('desenvolvimento'),
      teoria('rei-seguro'),
      partida('opera'),
      jogo('Chegue ao lance 10 com o rei rocado e as peças leves em jogo.'),
    ],
  },
  'posicao-calma': {
    ideia: 'Sem golpe à vista, melhore a sua pior peça.',
    passos: [
      teoria('como-pensar'),
      treino('posicao-calma'),
      teoria('casas-fracas'),
      partida('rubinstein'),
      jogo('Quando não houver nada para ganhar, pergunte qual peça sua está pior.'),
    ],
  },
  'usar-vantagem': {
    ideia: 'Na frente, troque peças e corte o contra-ataque.',
    passos: [
      teoria('quando-trocar'),
      final('mate-torre'),
      teoria('peao-passado'),
      jogo('Com material a mais, troque peças e fique longe de complicação.'),
    ],
  },
  'final-de-peoes': {
    ideia: 'No final o rei joga. Ele vai na frente do peão.',
    passos: [
      final('quadrado'),
      final('casas-criticas'),
      final('oposicao'),
      treino('final-de-peoes'),
    ],
  },
  'final-com-pecas': {
    ideia: 'Torre ativa vale mais que peão. Rei cortado perde.',
    passos: [final('lucena'), final('philidor'), final('torre-atras'), treino('final-com-pecas')],
  },
  relogio: {
    ideia: 'Gaste tempo onde a posição decide, e guarde para o fim.',
    passos: [
      teoria('como-pensar'),
      treino('posicao-calma'),
      jogo('Escolha uma partida com relógio e chegue ao lance 20 com metade do tempo.'),
    ],
  },
};

/** A seção do livro que combina com cada habilidade. Onde nenhuma combina, falta de propósito. */
export const LEITURAS: Partial<Record<Habilidade, { livro: string; secao: string }>> = {
  'ver-ameaca': { livro: 'chess-fundamentals', secao: '22' },
  'prever-golpe': { livro: 'chess-fundamentals', secao: '8' },
  'peca-de-graca': { livro: 'chess-fundamentals', secao: '5' },
  'mate-em-1': { livro: 'chess-fundamentals', secao: '1' },
  'mate-em-varios': { livro: 'chess-fundamentals', secao: '4' },
  'sair-da-abertura': { livro: 'chess-fundamentals', secao: '6' },
  'posicao-calma': { livro: 'chess-fundamentals', secao: '20' },
  'usar-vantagem': { livro: 'chess-fundamentals', secao: '27' },
  'final-de-peoes': { livro: 'chess-fundamentals', secao: '3' },
  'final-com-pecas': { livro: 'chess-fundamentals', secao: '28' },
};
