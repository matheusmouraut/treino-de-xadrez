import { type Chess, normalizeMove } from 'chessops/chess';
import { isNormal, type Role } from 'chessops/types';
import { makeSquare, parseUci } from 'chessops/util';
import { lancesLegais } from './partida.ts';

/** Um lance em notação descritiva inglesa, como nos livros até os anos 1980: `Kt - K B 3`. */
export type LanceDescritivo = {
  roque?: 'curto' | 'longo';
  peca?: Role;
  /** Lado de origem da peça: `K R` é a torre do rei. */
  lado?: 'K' | 'Q';
  /** Coluna do peão que joga: `B P x P`. */
  colunas?: string;
  /** Casa de origem entre parênteses: `R (B 3) - B 2`. */
  de?: Casa;
  para?: Casa;
  toma?: { peca: Role; lado?: 'K' | 'Q'; colunas?: string; em?: Casa };
  promove?: Role;
  xeque?: boolean;
  mate?: boolean;
};
type Casa = { colunas: string; fileira?: number };

/** `B` sozinho serve para a coluna do bispo do rei e a do bispo da dama. */
const COLUNAS: Record<string, string> = {
  'K R': 'h',
  'K Kt': 'g',
  'K B': 'f',
  'Q R': 'a',
  'Q Kt': 'b',
  'Q B': 'c',
  K: 'e',
  Q: 'd',
  R: 'ah',
  Kt: 'bg',
  B: 'cf',
};
const PECAS: Record<string, Role> = {
  K: 'king',
  Q: 'queen',
  R: 'rook',
  B: 'bishop',
  Kt: 'knight',
  P: 'pawn',
};
const COL = '(?:[KQ] ?(?:Kt|R|B)|Kt|R|B|K|Q)';
const CASA = `${COL} ?[1-8]`;
const PECA = `(?:${COL} P|[KQ] ?(?:Kt|R|B)|Kt|R|B|K|Q|P)`;
/** Reconhece um lance dentro de um texto corrido. */
export const LANCE_DESCRITIVO = new RegExp(
  String.raw`(?<![\w'-])(?:(?<!the |White |Black )(?:K|King) moves(?! back)|O ?- ?O(?: ?- ?O)?|(${PECA})(?: ?\((${CASA}|${COL})\))? ?(?:- ?(${CASA})|x ?(${PECA})(?: ?\((${CASA})\))?)(?![\w'])(?: ?\((Q|Kt|R|B)\))?)((?:,? ?(?:dis\.? ?ch|dbl\.? ?ch|ch|mate)\b\.?| ?e\. ?p\.)?)`,
  'g',
);

const colunas = (texto: string): string =>
  COLUNAS[texto.replace(/^([KQ]) ?(Kt|R|B)$/, '$1 $2')] ?? '';
function lerCasa(texto: string | undefined): Casa | undefined {
  const partes = texto && /^(.*?) ?([1-8])?$/.exec(texto);
  if (!partes) return undefined;
  const fileira = partes[2] && { fileira: Number(partes[2]) };
  return { colunas: colunas(partes[1] ?? ''), ...fileira };
}
function lerPeca(texto: string): { peca: Role; lado?: 'K' | 'Q'; colunas?: string } {
  const peao = /^(.+) P$/.exec(texto);
  if (peao) return { peca: 'pawn', colunas: colunas(peao[1] ?? '') };
  const dono = /^([KQ]) ?(Kt|R|B)$/.exec(texto);
  if (dono) return { peca: PECAS[dono[2] ?? ''] as Role, lado: dono[1] as 'K' | 'Q' };
  return { peca: PECAS[texto] as Role };
}

export function lerDescritivo(texto: string): LanceDescritivo | null {
  const achado = [...texto.trim().matchAll(LANCE_DESCRITIVO)][0];
  if (!achado || achado.index !== 0) return null;
  const [tudo, peca, de, para, toma, tomaEm, promove, sufixo] = achado;
  const lance: LanceDescritivo = {};
  if (/moves/.test(tudo)) lance.peca = 'king';
  else if (!peca) lance.roque = tudo.split('O').length > 3 ? 'longo' : 'curto';
  else {
    Object.assign(lance, lerPeca(peca));
    const origem = lerCasa(de);
    const destino = lerCasa(para);
    const em = lerCasa(tomaEm);
    if (origem) lance.de = origem;
    if (destino) lance.para = destino;
    if (toma) lance.toma = { ...lerPeca(toma), ...(em && { em }) };
    if (promove) lance.promove = PECAS[promove] as Role;
  }
  if (/ch/.test(sufixo ?? '')) lance.xeque = true;
  if (/mate/.test(sufixo ?? '')) lance.mate = true;
  return lance;
}

/** Bispo do rei branco anda nas casas claras; o do rei preto, nas escuras. */
function ladoBate(posicao: Chess, casa: number, peca: Role, lado: 'K' | 'Q'): boolean {
  const dono = posicao.board.getColor(casa);
  if (!dono) return false;
  if (peca === 'bishop') {
    const clara = ((casa & 7) + (casa >> 3)) % 2 === 1;
    return (clara === (dono === 'white')) === (lado === 'K');
  }
  const irmas = [...posicao.board.pieces(dono, peca)].map((c) => c & 7);
  const coluna = casa & 7;
  return lado === 'K' ? coluna === Math.max(...irmas) : coluna === Math.min(...irmas);
}

/** Lances legais que o texto pode querer dizer, em UCI. A notação antiga nem sempre é única. */
export function candidatosDescritivos(posicao: Chess, lance: LanceDescritivo): string[] {
  const naCasa = (casa: number, alvo: Casa, vez = posicao.turn) =>
    alvo.colunas.includes('abcdefgh'[casa & 7] as string) &&
    (alvo.fileira === undefined ||
      (vez === 'white' ? (casa >> 3) + 1 : 8 - (casa >> 3)) === alvo.fileira);
  const serve = (uci: string): boolean => {
    const lido = parseUci(uci);
    if (!lido || !isNormal(lido)) return false;
    const peca = posicao.board.getRole(lido.from);
    const roque = peca === 'king' && Math.abs((lido.from & 7) - (lido.to & 7)) > 1;
    if (lance.roque) return roque && (lance.roque === 'curto') === ((lido.to & 7) === 6);
    if (roque || peca !== lance.peca) return false;
    if (lance.de && !naCasa(lido.from, lance.de)) return false;
    if (lance.colunas && !lance.colunas.includes(uci[0] as string)) return false;
    if (lance.lado && peca && !ladoBate(posicao, lido.from, peca, lance.lado)) return false;
    if ((lido.promotion ?? 'queen') !== (lance.promove ?? 'queen')) return false;
    const enPassant = peca === 'pawn' && lido.to === posicao.epSquare;
    const tomada = enPassant ? 'pawn' : posicao.board.getRole(lido.to);
    if (lance.para) return !tomada && naCasa(lido.to, lance.para);
    const { toma } = lance;
    // "K moves": qualquer lance de rei serve.
    if (!toma && lance.peca === 'king') return true;
    if (!toma || tomada !== toma.peca) return false;
    if (toma.em && !naCasa(lido.to, toma.em)) return false;
    if (toma.colunas && !toma.colunas.includes(makeSquare(lido.to)[0] as string)) return false;
    return !toma.lado || enPassant || ladoBate(posicao, lido.to, toma.peca, toma.lado);
  };
  const achados = lancesLegais(posicao).filter(serve);
  if (achados.length < 2) return achados;
  if (!lance.roque && !lance.para && !lance.toma) return achados;
  // Com mais de um, o xeque escrito no livro desempata. A falta dele também.
  const deXeque = achados.filter((uci) => depoisDe(posicao, uci).isCheck());
  const quer = lance.xeque || lance.mate;
  const filtrados = quer ? deXeque : achados.filter((uci) => !deXeque.includes(uci));
  return filtrados.length ? filtrados : achados;
}

export function depoisDe(posicao: Chess, uci: string): Chess {
  const depois = posicao.clone();
  const lido = parseUci(uci);
  if (lido) depois.play(normalizeMove(posicao, lido));
  return depois;
}

/**
 * Acha a sequência que torna todos os lances legais: quando `P x P` tem dois sentidos, o que vem
 * depois costuma deixar só um. `ambigua` diz se ainda sobrou mais de uma leitura.
 */
export function lerLinhaDescritiva(
  posicao: Chess,
  lances: readonly (LanceDescritivo | string)[],
): { ucis: string[]; ambigua: boolean; outra?: string[] } {
  let melhor: string[] = [];
  let completas = 0;
  let outra: string[] | undefined;
  const descer = (atual: Chess, i: number, feitos: string[]) => {
    if (completas > 1) return;
    if (feitos.length > melhor.length) melhor = feitos;
    const lance = lances[i];
    if (!lance) {
      completas++;
      if (completas === 2) outra = feitos;
      return;
    }
    // Quem lê o livro pode dar o lance já em UCI, quando o texto não basta.
    const candidatos =
      typeof lance !== 'string'
        ? candidatosDescritivos(atual, lance)
        : lancesLegais(atual).filter((uci) => uci === lance);
    for (const uci of candidatos) {
      descer(depoisDe(atual, uci), i + 1, [...feitos, uci]);
    }
  };
  descer(posicao, 0, []);
  return { ucis: melhor, ambigua: completas > 1, ...(outra && { outra }) };
}
