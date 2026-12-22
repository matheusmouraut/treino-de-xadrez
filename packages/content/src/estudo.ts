import { type Cor, lerLance, Partida } from '@xadrez/core';

/**
 * Aberturas para decorar. Cada linha termina com o plano: para onde vão as peças e que avanço
 * buscar. Textos próprios. O teste confere se os lances são legais e se nenhum lance de quem
 * estuda é ruim para o motor.
 */
export type LinhaDeEstudo = { id: string; nome: string; lances: string[]; plano: string };
export type AberturaDeEstudo = {
  id: string;
  nome: string;
  cor: Cor;
  /** Contra o quê, para escolher repertório. */
  contra: string;
  ideia: string;
  linhas: LinhaDeEstudo[];
};

const abertura = (
  id: string,
  nome: string,
  cor: Cor,
  contra: string,
  ideia: string,
  linhas: [nome: string, lances: string, plano: string][],
): AberturaDeEstudo => ({
  id,
  nome,
  cor,
  contra,
  ideia,
  linhas: linhas.map(([titulo, texto, plano], i) => {
    let partida = Partida.nova();
    for (const lance of texto.split(' ')) {
      const uci = lerLance(partida.posicao, lance);
      if (!uci) throw new Error(`Lance ilegal em ${nome}, ${titulo}: ${lance}`);
      partida = partida.jogar(uci);
    }
    return { id: `${id}-${i + 1}`, nome: titulo, lances: partida.ucis, plano };
  }),
});

const criar = (): AberturaDeEstudo[] => [
  abertura(
    'italiana',
    'Italiana',
    'white',
    'Contra 1.e4 e5',
    'Desenvolva rápido e mire o ponto f7, que só o rei defende.',
    [
      [
        'Italiana lenta',
        'e4 e5 Cf3 Cc6 Bc4 Bc5 c3 Cf6 d3 d6 O-O',
        'Leve o cavalo de b1 para g3, passando por d2 e f1. Avance em d4 quando o centro estiver apoiado.',
      ],
      [
        'Dois Cavalos',
        'e4 e5 Cf3 Cc6 Bc4 Cf6 d3 Bc5 c3 d6 O-O',
        'O centro fica fechado por enquanto. Melhore as peças antes de avançar em d4.',
      ],
      [
        'Húngara',
        'e4 e5 Cf3 Cc6 Bc4 Be7 d4 d6 O-O',
        'Você tem mais espaço no centro. Desenvolva o cavalo em c3 e mantenha a tensão.',
      ],
    ],
  ),
  abertura(
    'gambito-da-dama',
    'Gambito da Dama',
    'white',
    'Contra 1.d4 d5',
    'Ofereça o peão c para tirar o peão preto do centro.',
    [
      [
        'Recusado, linha clássica',
        'd4 d5 c4 e6 Cc3 Cf6 Bg5 Be7 e3 O-O Cf3',
        'Torre em c1, bispo em d3 e roque. A coluna c é o caminho natural.',
      ],
      [
        'Recusado, variante das trocas',
        'd4 d5 c4 e6 Cc3 Cf6 cxd5 exd5 Bg5 Be7 e3 c6 Bd3',
        'É a estrutura Carlsbad. Faça o ataque de minoria com o peão b até b5, ou prepare e4.',
      ],
      [
        'Aceito',
        'd4 d5 c4 dxc4 Cf3 Cf6 e3 e6 Bxc4 c5 O-O',
        'Recupere o peão sem pressa. Depois jogue pela atividade, mesmo com o peão d isolado.',
      ],
      [
        'Eslava',
        'd4 d5 c4 c6 Cf3 Cf6 Cc3 dxc4 a4 Bf5 e3 e6 Bxc4',
        'Roque e prepare o avanço e4 para abrir o jogo contra o bispo de f5.',
      ],
      [
        'Contra-ataque Albin',
        'd4 d5 c4 e5 dxe5 d4 Cf3 Cc6 g3',
        'Bispo em g2 e roque. O peão de d4 das pretas vira alvo.',
      ],
    ],
  ),
  abertura(
    'londres',
    'Londres',
    'white',
    'Contra quase tudo depois de 1.d4',
    'O mesmo desenho de peças contra quase tudo: bispo em f4, peões em c3, d4 e e3.',
    [
      [
        'Contra ...d5',
        'd4 d5 Bf4 Cf6 e3 c5 c3 Cc6 Cd2 e6 Cgf3',
        'Bispo em d3 e cavalo em e5. A partir daí, o ataque é na ala do rei.',
      ],
      [
        'Contra ...g6',
        'd4 Cf6 Bf4 g6 e3 Bg7 Cf3 O-O Be2 d6 h3',
        'O lance h3 guarda uma casa de fuga para o bispo de f4. Roque e avance em c4.',
      ],
    ],
  ),
  abertura(
    'contra-siciliana',
    'Siciliana Aberta',
    'white',
    'Contra 1.e4 c5',
    'Troque o peão d pelo peão c e use a vantagem de desenvolvimento.',
    [
      [
        'Com ...d6',
        'e4 c5 Cf3 d6 d4 cxd4 Cxd4 Cf6 Cc3 a6 Be2',
        'Roque, bispo em e3 e peão em f4. O cavalo de d4 é a sua melhor peça.',
      ],
      [
        'Com ...Cc6',
        'e4 c5 Cf3 Cc6 d4 cxd4 Cxd4 Cf6 Cc3 d6 Be2',
        'Não troque o cavalo de d4 sem motivo. Prepare f4 depois do roque.',
      ],
    ],
  ),
  abertura(
    'contra-francesa',
    'Avanço contra a Francesa',
    'white',
    'Contra 1.e4 e6',
    'Feche o centro com e5 e ganhe espaço na ala do rei.',
    [
      [
        'Linha principal',
        'e4 e6 d4 d5 e5 c5 c3 Cc6 Cf3 Db6 a3',
        'Prepare b4 para ganhar espaço. Defenda d4, que é o alvo das pretas.',
      ],
    ],
  ),
  abertura(
    'contra-caro',
    'Avanço contra a Caro-Kann',
    'white',
    'Contra 1.e4 c6',
    'Ganhe espaço com e5 e desenvolva com calma.',
    [
      [
        'Linha principal',
        'e4 c6 d4 d5 e5 Bf5 Cf3 e6 Be2 c5 Be3',
        'Roque e responda à pressão em d4. O cavalo de b1 vai para d2.',
      ],
    ],
  ),
  abertura(
    'caro-kann',
    'Caro-Kann',
    'black',
    'Contra 1.e4',
    'Dispute o centro com ...d5 e tire o bispo de c8 antes de fechar a diagonal.',
    [
      [
        'Clássica',
        'e4 c6 d4 d5 Cc3 dxe4 Cxe4 Bf5 Cg3 Bg6 Cf3 Cd7',
        'Jogue ...e6, ...Cgf6 e ...Be7. Busque a ruptura ...c5 depois do roque.',
      ],
      [
        'Avanço',
        'e4 c6 d4 d5 e5 Bf5 Cf3 e6 Be2 c5',
        'O alvo é o peão de d4. Cavalo em c6 e pressão com a dama em b6.',
      ],
      [
        'Trocas',
        'e4 c6 d4 d5 exd5 cxd5 Bd3 Cc6 c3 Cf6 Bf4 Bg4',
        'O ataque de minoria agora é seu: ...b5 e ...b4 contra o peão de c3.',
      ],
      [
        'Fantasia',
        'e4 c6 d4 d5 f3 e6 Cc3 Bb4',
        'O avanço f3 enfraquece o rei branco. Pressione o centro com ...c5 mais tarde.',
      ],
    ],
  ),
  abertura(
    'recusado',
    'Gambito da Dama Recusado',
    'black',
    'Contra 1.d4',
    'Segure o centro com ...d5 e ...e6 e desenvolva sem criar fraquezas.',
    [
      [
        'Clássica',
        'd4 d5 c4 e6 Cc3 Cf6 Bg5 Be7 e3 O-O Cf3 h6 Bh4 b6',
        'Bispo em b7 e a ruptura ...c5. É assim que o bispo de c8 ganha vida.',
      ],
      [
        'Trocas',
        'd4 d5 c4 e6 Cc3 Cf6 cxd5 exd5 Bg5 c6 e3 Be7 Bd3 O-O',
        'Torre em e8 e cavalo em e4. Seu jogo é no centro e na ala do rei.',
      ],
      [
        'Contra o Londres',
        'd4 d5 Bf4 Cf6 e3 c5 c3 Cc6 Cd2 e6 Cgf3 Bd6',
        'Ofereça a troca do bispo bom das brancas. Depois pense em ...e5.',
      ],
    ],
  ),
  abertura(
    'aberto',
    'Defesa com 1...e5',
    'black',
    'Contra 1.e4',
    'Ocupe o centro na mesma hora e desenvolva peça por peça.',
    [
      [
        'Contra a Italiana',
        'e4 e5 Cf3 Cc6 Bc4 Bc5 c3 Cf6 d3 d6 O-O O-O',
        'Jogue ...a6 e ...Ba7 para guardar o bispo. O avanço ...d5 liberta o jogo.',
      ],
      [
        'Contra a Espanhola',
        'e4 e5 Cf3 Cc6 Bb5 a6 Ba4 Cf6 O-O Be7 Te1 b5 Bb3 d6 c3 O-O',
        'Reposicione o cavalo com ...Ca5 e avance ...c5 para ganhar espaço.',
      ],
      [
        'Contra a Escocesa',
        'e4 e5 Cf3 Cc6 d4 exd4 Cxd4 Cf6 Cxc6 bxc6 e5 De7',
        'A dama em e7 ataca o peão de e5. Desenvolva com ...Cd5 e ...Ba6.',
      ],
      [
        'Contra o Gambito do Rei',
        'e4 e5 f4 d5 exd5 exf4 Cf3 Cf6',
        'Devolva o peão se preciso. Desenvolva rápido com ...Bd6 e roque.',
      ],
    ],
  ),
  abertura(
    'siciliana-najdorf',
    'Siciliana Najdorf',
    'black',
    'Contra 1.e4',
    'Desequilibre desde o começo: o peão c pelo peão d, com maioria no centro.',
    [
      [
        'Contra Be2',
        'e4 c5 Cf3 d6 d4 cxd4 Cxd4 Cf6 Cc3 a6 Be2 e5 Cb3 Be7',
        'Bispo em e6 e torre em c8. Prepare a ruptura ...d5.',
      ],
      [
        'Contra Bg5',
        'e4 c5 Cf3 d6 d4 cxd4 Cxd4 Cf6 Cc3 a6 Bg5 e6 f4 Be7',
        'Expanda com ...b5 e use a coluna c. Cuidado com e5.',
      ],
    ],
  ),
];

let prontas: AberturaDeEstudo[] | null = null;
/** Montadas só quando alguém abre a tela. */
export const aberturasDeEstudo = () => (prontas ??= criar());

export type FinalDeEstudo = {
  id: string;
  nome: string;
  grupo: 'Mates básicos' | 'Rei e peão' | 'Torre e peão' | 'Outros finais';
  fen: string;
  cor: Cor;
  meta: 'vencer' | 'empatar';
  /** O que saber antes de jogar. */
  ideia: string[];
};

/** Posições clássicas, de domínio comum. O teste confere com o motor se a meta é possível. */
export const FINAIS: FinalDeEstudo[] = [
  {
    id: 'mate-dama',
    nome: 'Mate com a dama',
    grupo: 'Mates básicos',
    fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1',
    cor: 'white',
    meta: 'vencer',
    ideia: [
      'Encolha o espaço do rei com a dama, a um salto de cavalo dele.',
      'Com o rei preso na borda, traga o seu rei.',
      'Antes de cada lance, confira se o rei adversário tem casa. Sem casa e sem xeque é empate.',
    ],
  },
  {
    id: 'mate-duas-torres',
    nome: 'Mate com duas torres',
    grupo: 'Mates básicos',
    fen: '8/8/8/4k3/8/8/8/R3K2R w - - 0 1',
    cor: 'white',
    meta: 'vencer',
    ideia: [
      'Uma torre fecha uma fileira, a outra dá xeque na seguinte.',
      'Se o rei atacar uma torre, leve-a para o outro lado do tabuleiro.',
    ],
  },
  {
    id: 'mate-torre',
    nome: 'Mate com uma torre',
    grupo: 'Mates básicos',
    fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1',
    cor: 'white',
    meta: 'vencer',
    ideia: [
      'A torre corta o rei em uma caixa. O seu rei ajuda a encolher a caixa.',
      'Com os reis frente a frente, o xeque da torre empurra o rei para trás.',
      'Se o rei adversário não quiser ficar de frente, gaste um lance com a torre.',
    ],
  },
  {
    id: 'mate-dois-bispos',
    nome: 'Mate com dois bispos',
    grupo: 'Mates básicos',
    fen: '8/8/8/4k3/8/8/8/2B1KB2 w - - 0 1',
    cor: 'white',
    meta: 'vencer',
    ideia: [
      'Bispos lado a lado formam um muro de diagonais.',
      'O rei precisa participar: leve o rei adversário para um canto.',
    ],
  },
  {
    id: 'quadrado',
    nome: 'Regra do quadrado',
    grupo: 'Rei e peão',
    fen: '8/8/8/8/P4k2/8/8/7K w - - 0 1',
    cor: 'white',
    meta: 'vencer',
    ideia: [
      'Desenhe um quadrado do peão até a casa de promoção.',
      'Se o rei adversário não entra nele, o peão corre sozinho.',
    ],
  },
  {
    id: 'casas-criticas',
    nome: 'Rei na frente do peão',
    grupo: 'Rei e peão',
    fen: '8/8/4k3/8/3K4/8/4P3/8 w - - 0 1',
    cor: 'white',
    meta: 'vencer',
    ideia: [
      'O rei vai na frente e o peão fica atrás, guardado.',
      'Frente a frente com uma casa no meio, quem não precisa jogar está melhor. É a oposição.',
      'Avance o peão só para passar a vez ao adversário.',
    ],
  },
  {
    id: 'oposicao',
    nome: 'Defender com a oposição',
    grupo: 'Rei e peão',
    fen: '4k3/8/8/4K3/4P3/8/8/8 b - - 0 1',
    cor: 'black',
    meta: 'empatar',
    ideia: [
      'Fique de frente para o rei adversário, com uma casa no meio.',
      'Ao recuar, volte em linha reta, na coluna do peão.',
    ],
  },
  {
    id: 'lucena',
    nome: 'Posição de Lucena',
    grupo: 'Torre e peão',
    fen: '1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1',
    cor: 'white',
    meta: 'vencer',
    ideia: [
      'Afaste o rei adversário com um xeque de torre.',
      'Suba a torre até a quarta fileira. Ela vai servir de ponte.',
      'Saia com o rei e use a torre para bloquear os xeques.',
    ],
  },
  {
    id: 'philidor',
    nome: 'Defesa de Philidor',
    grupo: 'Torre e peão',
    fen: '4k3/7R/8/3KP3/8/8/8/r7 b - - 0 1',
    cor: 'black',
    meta: 'empatar',
    ideia: [
      'Ponha a torre na sexta fileira para o rei branco não entrar.',
      'Quando o peão avançar para lá, desça a torre e dê xeques por trás.',
    ],
  },
  {
    id: 'bispo-errado',
    nome: 'Bispo da cor errada',
    grupo: 'Outros finais',
    fen: '8/5k2/8/6KP/8/3B4/8/8 b - - 0 1',
    cor: 'black',
    meta: 'empatar',
    ideia: [
      'O bispo não controla a casa em que o peão promove.',
      'Leve o rei ao canto e não saia de lá.',
    ],
  },
  {
    id: 'dama-contra-peao',
    nome: 'Dama contra peão na sétima',
    grupo: 'Outros finais',
    fen: '7K/8/8/8/8/Q7/3pk3/8 w - - 0 1',
    cor: 'white',
    meta: 'vencer',
    ideia: [
      'Aproxime a dama com xeques até o rei tapar o próprio peão.',
      'Toda vez que ele tapar, ganhe um lance e traga o seu rei.',
    ],
  },
];
