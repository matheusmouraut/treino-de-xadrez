import { attacks, kingAttacks } from 'chessops/attacks';
import type { Chess } from 'chessops/chess';
import type { Color, SquareName } from 'chessops/types';
import { makeSquare, opposite } from 'chessops/util';
import {
  casasDoFato,
  chamar,
  descreverFeito,
  inicial,
  linhaEmPortugues,
  lista,
} from './comentario.ts';
import { type Fato, fatosDaLinha, type PecaEm } from './fatos.ts';
import { motivoDoLance } from './ideias.ts';
import { lancesLegais, Partida } from './partida.ts';

export type Marca = { casa: string; tom: 'foco' | 'bloqueada' | 'coberta' };
/** Uma parada da explicação: a posição, o lance que levou até ela e o porquê. */
export type Quadro = {
  fen: string;
  vez: Color;
  xeque: boolean;
  uci?: string;
  san?: string;
  texto: string;
  marcas: Marca[];
  /** Setas em UCI. */
  setas?: string[];
};

const pecaEm = (p: Chess, casa: number): PecaEm => {
  const peca = p.board.get(casa);
  if (!peca) throw new Error(`Casa vazia: ${makeSquare(casa)}`);
  return { casa: makeSquare(casa), peca: peca.role, cor: peca.color };
};

/** Por que é mate: quem dá o xeque e o que tira cada casa em volta do rei. */
export function explicarMate(p: Chess): { texto: string; marcas: Marca[] } {
  const rei = p.board.kingOf(p.turn);
  if (rei === undefined || !p.isCheckmate()) throw new Error('Não é mate');
  const rival = opposite(p.turn);
  const xeques = [...p.ctx().checkers].map((c) => pecaEm(p, c));
  const semRei = p.board.occupied.without(rei);
  const bloqueadas: SquareName[] = [];
  const cobertas = new Map<string, SquareName[]>();
  for (const casa of kingAttacks(rei)) {
    if (p.board[p.turn].has(casa)) {
      bloqueadas.push(makeSquare(casa));
      continue;
    }
    const quem = [...p.board[rival]].find((c) => {
      const peca = p.board.get(c);
      return c !== casa && !!peca && attacks(peca, c, semRei).has(casa);
    });
    if (quem === undefined) throw new Error(`Casa livre: ${makeSquare(casa)}`);
    const nome = chamar(pecaEm(p, quem));
    cobertas.set(nome, [...(cobertas.get(nome) ?? []), makeSquare(casa)]);
  }
  const frases = [
    `${inicial(lista(xeques.map(chamar)))} ${xeques.length > 1 ? 'dão' : 'dá'} xeque.`,
    ...(bloqueadas.length
      ? [
          `As próprias peças ocupam ${lista(bloqueadas)}.`.replace(
            'As próprias peças ocupam',
            bloqueadas.length > 1 ? 'As próprias peças ocupam' : 'Uma peça dele ocupa',
          ),
        ]
      : []),
    ...(cobertas.size
      ? [
          `${inicial(lista([...cobertas].map(([nome, casas]) => `${nome} cobre ${lista(casas)}`)))}.`,
        ]
      : []),
    'Não dá para tomar nem bloquear: xeque-mate.',
  ];
  return {
    texto: frases.join(' '),
    marcas: [
      ...xeques.map((x) => ({ casa: x.casa, tom: 'foco' as const })),
      ...bloqueadas.map((casa) => ({ casa, tom: 'bloqueada' as const })),
      ...[...cobertas.values()].flat().map((casa) => ({ casa, tom: 'coberta' as const })),
    ],
  };
}

const ORDEM: Fato['tipo'][] = [
  'garfo',
  'espeto',
  'descoberto',
  'peca-solta',
  'cravada',
  'presa',
  'promocao',
];

/** O que o lance faz, só com o que dá para provar no tabuleiro. Vazio quando não há o que dizer. */
function explicarLance(
  antes: Partida,
  linha: readonly string[],
  meu: boolean,
): { texto: string; marcas: Marca[] } {
  const depois = antes.jogar(linha[0] as string);
  const { posicao } = depois;
  if (posicao.isCheckmate()) return explicarMate(posicao);
  const uci = linha[0] as string;
  const para = uci.slice(2, 4);
  const alvo = [...antes.posicao.board.occupied].find((c) => makeSquare(c) === para);
  const tomada =
    alvo !== undefined && antes.posicao.board.getColor(alvo) !== antes.vez
      ? pecaEm(antes.posicao, alvo)
      : null;
  const xeque = posicao.isCheck();
  if (posicao.isStalemate()) {
    return { texto: 'Sem lance e sem xeque: afogamento, empate.', marcas: [] };
  }
  const frases: string[] = [];
  const marcas: Marca[] = [];
  const legais = lancesLegais(antes.posicao).length;
  const origem = [...antes.posicao.board[antes.vez]].find((c) => makeSquare(c) === uci.slice(0, 2));
  const peca = origem === undefined ? undefined : antes.posicao.board.getRole(origem);
  const respondeAoXeque =
    antes.posicao.isCheck() && !tomada
      ? peca === 'king'
        ? 'O rei sai do xeque.'
        : 'Bloqueia o xeque.'
      : null;
  if (!meu && legais === 1) frases.push('É o único lance possível.');
  const [fato] = meu
    ? fatosDaLinha(antes.posicao, linha)
        .filter((f) => f.em === 0 && f.fato.tipo !== 'mate')
        .map((f) => f.fato)
        .sort((a, b) => ORDEM.indexOf(a.tipo) - ORDEM.indexOf(b.tipo))
    : [];
  if (fato) {
    frases.push(`${inicial(descreverFeito(fato))}.`);
    marcas.push(...casasDoFato(fato).map((casa) => ({ casa, tom: 'foco' as const })));
  } else if (tomada) frases.push(`Toma ${chamar(tomada)}.`);
  else if (respondeAoXeque && !frases.length) frases.push(respondeAoXeque);
  if (xeque) {
    frases.push(
      !meu
        ? 'É xeque.'
        : lancesLegais(posicao).length === 1
          ? 'É xeque, e só existe uma resposta.'
          : 'É xeque: o adversário precisa responder agora.',
    );
  }
  if (!frases.length) {
    // Sem golpe, o motivo é o que o lance faz na posição.
    const { texto, casas } = motivoDoLance(antes, [uci], meu ? 2 : 1);
    frases.push(
      texto ||
        (!meu
          ? 'O adversário espera.'
          : linha.length > 1
            ? 'Lance de preparação: a ideia aparece a seguir.'
            : 'A sequência termina aqui.'),
    );
    marcas.push(...casas.map((casa) => ({ casa, tom: 'foco' as const })));
  }
  return { texto: frases.join(' '), marcas };
}

/**
 * Transforma uma sequência em paradas explicadas. `notas` são textos escritos, por meio-lance, e
 * valem mais que o texto automático. Uma nota vazia deixa só o lance.
 */
export function narrar(pedido: {
  fen: string;
  lances: readonly string[];
  /** Lado de quem está aprendendo. */
  cor: Color;
  abertura: string;
  notas?: readonly (string | undefined)[];
}): Quadro[] {
  const { fen, lances, cor, abertura, notas = [] } = pedido;
  const completa = Partida.deLances([...lances], fen);
  const nomes = linhaEmPortugues(completa.ate(0).posicao, lances);
  const quadro = (i: number): Quadro => {
    const p = completa.ate(i);
    const base = { fen: p.fen, vez: p.vez, xeque: p.posicao.isCheck() };
    if (!i) return { ...base, texto: abertura, marcas: [] };
    const antes = completa.ate(i - 1);
    const { texto, marcas } = explicarLance(antes, lances.slice(i - 1), antes.vez === cor);
    const primeiroDele = i === 1 && antes.vez !== cor && lances.length > 1;
    return {
      ...base,
      uci: lances[i - 1] as string,
      san: nomes[i - 1] as string,
      texto: notas[i - 1] ?? (primeiroDele ? 'O adversário joga, e abre a chance.' : texto),
      marcas,
    };
  };
  return Array.from({ length: lances.length + 1 }, (_, i) => quadro(i));
}
