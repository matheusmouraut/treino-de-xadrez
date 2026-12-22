import { lerLance, type Linha, Partida } from '@xadrez/core';

/**
 * Aberturas que os personagens jogam. Só os primeiros lances: depois o modelo segue sozinho.
 * Sequências de domínio comum, na notação em português. O teste confere se todas são legais.
 */
const LINHAS = {
  italiana: [
    'e4 e5 Cf3 Cc6 Bc4 Bc5 c3 Cf6 d3',
    'e4 e5 Cf3 Cc6 Bc4 Cf6 d3 Bc5',
    'e4 e5 Cf3 Cc6 Bc4 Be7 d4',
  ],
  evans: ['e4 e5 Cf3 Cc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4', 'e4 e5 Cf3 Cc6 Bc4 Cf6 Cg5 d5 exd5'],
  espanhola: [
    'e4 e5 Cf3 Cc6 Bb5 a6 Ba4 Cf6 O-O Be7 Te1 b5 Bb3 d6 c3',
    'e4 e5 Cf3 Cc6 Bb5 Cf6 O-O Cxe4 d4',
    'e4 e5 Cf3 Cc6 Bb5 d6 d4',
  ],
  escocesa: ['e4 e5 Cf3 Cc6 d4 exd4 Cxd4 Cf6 Cxc6', 'e4 e5 Cf3 Cc6 d4 exd4 Cxd4 Bc5 Be3'],
  'gambito-do-rei': ['e4 e5 f4 exf4 Cf3 g5 h4', 'e4 e5 f4 exf4 Cf3 d6 d4', 'e4 e5 f4 d5 exd5'],
  viena: ['e4 e5 Cc3 Cf6 f4 d5 fxe5 Cxe4 Cf3', 'e4 e5 Cc3 Cc6 Bc4 Cf6 d3'],
  dinamarquesa: ['e4 e5 d4 exd4 c3 dxc3 Bc4', 'e4 e5 d4 exd4 c3 d5 exd5'],
  quatro: ['e4 e5 Cf3 Cc6 Cc3 Cf6 Bb5', 'e4 e5 Cf3 Cf6 Cc3 Cc6 Bb5'],
  'contra-siciliana': ['e4 c5 Cf3 d6 d4 cxd4 Cxd4 Cf6 Cc3', 'e4 c5 Cf3 Cc6 d4 cxd4 Cxd4 Cf6 Cc3'],
  alapin: ['e4 c5 c3 d5 exd5 Dxd5 d4', 'e4 c5 c3 Cf6 e5 Cd5 d4'],
  morra: ['e4 c5 d4 cxd4 c3 dxc3 Cxc3 Cc6 Cf3 d6 Bc4'],
  'contra-francesa': ['e4 e6 d4 d5 Cc3 Cf6 Bg5', 'e4 e6 d4 d5 e5 c5 c3', 'e4 e6 d4 d5 exd5 exd5'],
  'contra-caro': ['e4 c6 d4 d5 e5 Bf5 Cf3', 'e4 c6 d4 d5 Cc3 dxe4 Cxe4', 'e4 c6 d4 d5 exd5 cxd5'],
  londres: ['d4 d5 Bf4 Cf6 e3 c5 c3 Cc6 Cd2', 'd4 Cf6 Bf4 e6 e3 c5 c3', 'd4 Cf6 Bf4 g6 e3 Bg7 Cf3'],
  colle: ['d4 d5 Cf3 Cf6 e3 e6 Bd3 c5 c3', 'd4 Cf6 Cf3 e6 e3 c5 Bd3'],
  'gambito-da-dama': [
    'd4 d5 c4 e6 Cc3 Cf6 Bg5 Be7 e3 O-O Cf3',
    'd4 d5 c4 e6 Cc3 Cf6 cxd5 exd5 Bg5',
    'd4 d5 c4 c6 Cf3 Cf6 Cc3',
    'd4 d5 c4 dxc4 Cf3 Cf6 e3',
  ],
  'contra-indias': [
    'd4 Cf6 c4 g6 Cc3 Bg7 e4 d6 Cf3 O-O Be2',
    'd4 Cf6 c4 e6 Cc3 Bb4 e3',
    'd4 Cf6 c4 e6 Cf3 b6 g3',
  ],
  catalã: ['d4 Cf6 c4 e6 g3 d5 Bg2 Be7 Cf3 O-O O-O', 'd4 d5 c4 e6 g3 Cf6 Bg2 dxc4 Cf3'],
  inglesa: ['c4 e5 Cc3 Cf6 g3 d5 cxd5 Cxd5 Bg2', 'c4 c5 Cc3 Cc6 g3 g6 Bg2', 'c4 Cf6 Cc3 e6 e4'],
  reti: ['Cf3 d5 g3 Cf6 Bg2 e6 O-O Be7 d3', 'Cf3 Cf6 g3 g6 Bg2 Bg7 O-O', 'Cf3 d5 c4 e6 g3'],

  'aberto-solido': [
    'e4 e5 Cf3 Cc6 Bc4 Bc5 c3 Cf6',
    'e4 e5 Cf3 Cc6 Bb5 a6 Ba4 Cf6 O-O Be7',
    'e4 e5 Cf3 Cc6 d4 exd4 Cxd4 Cf6',
    'e4 e5 Cc3 Cf6',
    'e4 e5 f4 d5',
  ],
  petrov: ['e4 e5 Cf3 Cf6 Cxe5 d6 Cf3 Cxe4 d4 d5', 'e4 e5 Cf3 Cf6 d4 Cxe4', 'e4 e5 Bc4 Cf6'],
  'dois-cavalos': ['e4 e5 Cf3 Cc6 Bc4 Cf6 Cg5 d5 exd5 Ca5', 'e4 e5 Cf3 Cc6 Bb5 f5'],
  escandinava: ['e4 d5 exd5 Dxd5 Cc3 Da5 d4 Cf6 Cf3 c6', 'e4 d5 exd5 Dxd5 Cc3 Dd6 d4 Cf6'],
  najdorf: ['e4 c5 Cf3 d6 d4 cxd4 Cxd4 Cf6 Cc3 a6', 'e4 c5 Cc3 Cc6', 'e4 c5 c3 Cf6 e5 Cd5'],
  dragao: ['e4 c5 Cf3 d6 d4 cxd4 Cxd4 Cf6 Cc3 g6 Be3 Bg7', 'e4 c5 Cc3 Cc6 g3 g6', 'e4 c5 c3 d5'],
  francesa: ['e4 e6 d4 d5 e5 c5 c3 Cc6 Cf3 Db6', 'e4 e6 d4 d5 Cc3 Cf6', 'e4 e6 d4 d5 Cd2 Cf6'],
  caro: ['e4 c6 d4 d5 e5 Bf5', 'e4 c6 d4 d5 Cc3 dxe4 Cxe4 Bf5', 'e4 c6 d4 d5 exd5 cxd5'],
  recusado: ['d4 d5 c4 e6 Cc3 Cf6 Bg5 Be7', 'd4 d5 Bf4 Cf6 e3 c5', 'd4 d5 Cf3 Cf6 c4 e6'],
  eslava: ['d4 d5 c4 c6 Cf3 Cf6 Cc3 dxc4 a4 Bf5', 'd4 d5 Bf4 Cf6 e3 c6', 'd4 d5 Cf3 Cf6 c4 c6'],
  'india-do-rei': [
    'd4 Cf6 c4 g6 Cc3 Bg7 e4 d6 Cf3 O-O Be2 e5',
    'd4 Cf6 Bf4 g6 e3 Bg7',
    'c4 Cf6 Cc3 g6 e4 d6',
    'd4 Cf6 Cf3 g6 c4 Bg7',
  ],
  nimzo: ['d4 Cf6 c4 e6 Cc3 Bb4 e3 O-O', 'd4 Cf6 c4 e6 Cf3 b6', 'd4 Cf6 Bf4 e6 e3 c5'],
  holandesa: ['d4 f5 g3 Cf6 Bg2 e6 Cf3 Be7', 'd4 f5 c4 Cf6 Cc3 g6', 'c4 f5 Cc3 Cf6'],
  budapeste: ['d4 Cf6 c4 e5 dxe5 Cg4 Bf4 Cc6', 'd4 Cf6 Cf3 e6', 'd4 Cf6 Bf4 e6'],
  albin: ['d4 d5 c4 e5 dxe5 d4 Cf3 Cc6', 'd4 d5 Bf4 c5', 'd4 d5 Cf3 Cf6'],
} satisfies Record<string, string[]>;

export type Abertura = keyof typeof LINHAS;
export const ABERTURAS = Object.keys(LINHAS) as Abertura[];

function paraUci(id: string, texto: string): Linha {
  let partida = Partida.nova();
  for (const lance of texto.split(' ')) {
    const uci = lerLance(partida.posicao, lance);
    if (!uci) throw new Error(`Lance ilegal na abertura ${id}: ${lance} em "${texto}"`);
    partida = partida.jogar(uci);
  }
  return { id, lances: partida.lances.map((l) => l.uci) };
}

export const linhasDe = (aberturas: readonly Abertura[]): Linha[] =>
  aberturas.flatMap((id) => LINHAS[id].map((texto) => paraUci(id, texto)));
