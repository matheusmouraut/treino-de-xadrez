import { type Chess, normalizeMove } from 'chessops/chess';
import { makeFen } from 'chessops/fen';
import {
  type ChildNode,
  type Node,
  parsePgn,
  type PgnNodeData,
  startingPosition,
} from 'chessops/pgn';
import { makeSanAndPlay, parseSan } from 'chessops/san';
import { isNormal } from 'chessops/types';
import { uciPadrao } from './partida.ts';

/** Uma partida de PGN com tudo que ela traz. No texto, `[[12]]` é o lance 12 da árvore. */
export type PartidaComentada = {
  titulo: string;
  detalhe: string;
  fen: string;
  nos: [pai: number, uci: string, san: string][];
  blocos: { t: 'p' | 'lances'; pt: string }[];
};

const SINAIS: Record<number, string> = { 1: '!', 2: '?', 3: '!!', 4: '??', 5: '!?', 6: '?!' };
/** Setas e relógio que os sites guardam dentro do comentário. E as marcas que o leitor usa. */
const limparComentario = (texto: string) =>
  texto
    .replace(/\[%[^\]]*\]/g, ' ')
    .replace(/\[\[|\]\]/g, ' ')
    .replace(/[*^]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** Lê todas as partidas do arquivo, terminadas ou não. Lance ilegal encerra só aquela linha. */
export function lerPgnComentado(texto: string): PartidaComentada[] {
  return parsePgn(texto).flatMap((jogo) => {
    const inicio = startingPosition(jogo.headers);
    // Só xadrez normal: as variantes têm outras regras.
    if (inicio.isErr || inicio.value.rules !== 'chess') return [];
    const partida = escrever(jogo.moves, inicio.value as Chess, jogo.comments ?? []);
    const de = (nome: string) => {
      const valor = jogo.headers.get(nome) ?? '';
      return /^[?.\s]*$/.test(valor) ? '' : valor;
    };
    const [brancas, pretas] = [de('White'), de('Black')];
    if (!partida.blocos.length) return [];
    return [
      {
        ...partida,
        titulo:
          brancas && pretas
            ? `${brancas} x ${pretas}`
            : brancas || pretas || de('Event') || 'Sem nome',
        detalhe: [de('Event'), de('Date').replace(/\.\?\?/g, ''), de('Result').replace('*', '')]
          .filter(Boolean)
          .join(', '),
      },
    ];
  });
}

function escrever(raiz: Node<PgnNodeData>, inicial: Chess, antes: string[]) {
  const nos: PartidaComentada['nos'] = [];
  const blocos: PartidaComentada['blocos'] = [];
  let linha = '';
  const fecharLinha = () => {
    if (linha) blocos.push({ t: 'lances', pt: linha.trim() });
    linha = '';
  };
  const paragrafo = (pt: string) => {
    if (!pt) return;
    fecharLinha();
    blocos.push({ t: 'p', pt });
  };
  /** Joga e devolve a marca do lance, ou nulo se ele não couber na posição. */
  const jogar = (filho: ChildNode<PgnNodeData>, pai: number, posicao: Chess) => {
    const lance = parseSan(posicao, filho.data.san);
    if (!lance || !isNormal(lance)) return null;
    const uci = uciPadrao(posicao, normalizeMove(posicao, lance) as typeof lance);
    nos.push([pai, uci, makeSanAndPlay(posicao, lance)]);
    const sinais = (filho.data.nags ?? []).map((n) => SINAIS[n] ?? '').join('');
    return { no: nos.length - 1, texto: `[[${nos.length - 1}]]${sinais}` };
  };
  const numerar = (posicao: Chess, comecando: boolean) =>
    posicao.turn === 'white'
      ? `${posicao.fullmoves}. `
      : comecando
        ? `${posicao.fullmoves}... `
        : '';

  /** Uma variante inteira em um parágrafo só, com as de dentro entre parênteses. */
  const variante = (primeiro: ChildNode<PgnNodeData>, pai: number, de: Chess): string => {
    let texto = '';
    let filho: ChildNode<PgnNodeData> | undefined = primeiro;
    let recomeca = true;
    const posicao = de.clone();
    while (filho) {
      const numero = numerar(posicao, recomeca);
      const anterior = posicao.clone();
      const feito = jogar(filho, pai, posicao);
      if (!feito) break;
      const comentario = limparComentario((filho.data.comments ?? []).join(' '));
      const abertura = limparComentario((filho.data.startingComments ?? []).join(' '));
      texto += `${abertura && `${abertura} `}${numero}${feito.texto} ${comentario && `${comentario} `}`;
      recomeca = !!comentario;
      pai = feito.no;
      const irmas: ChildNode<PgnNodeData>[] = filho === primeiro ? [] : (irmasDe.get(filho) ?? []);
      for (const irma of irmas) {
        texto += `(${variante(irma, nos[feito.no]?.[0] ?? -1, anterior)}) `;
        recomeca = true;
      }
      const [seguinte, ...outras]: ChildNode<PgnNodeData>[] = filho.children;
      if (seguinte) irmasDe.set(seguinte, outras);
      filho = seguinte;
    }
    return texto.trim();
  };
  const irmasDe = new Map<ChildNode<PgnNodeData>, ChildNode<PgnNodeData>[]>();

  paragrafo(limparComentario(antes.join(' ')));
  const posicao = inicial.clone();
  let pai = -1;
  let no: Node<PgnNodeData> = raiz;
  let recomeca = true;
  while (no.children.length) {
    const [filho, ...outras] = no.children;
    if (!filho) break;
    const anterior = posicao.clone();
    paragrafo(limparComentario((filho.data.startingComments ?? []).join(' ')));
    const numero = numerar(posicao, recomeca || !linha);
    const feito = jogar(filho, pai, posicao);
    if (!feito) break;
    linha += `${numero}${feito.texto} `;
    recomeca = false;
    // Um par de lances por linha, como nos livros.
    if (anterior.turn === 'black') fecharLinha();
    const comentario = limparComentario((filho.data.comments ?? []).join(' '));
    paragrafo(comentario);
    for (const outra of outras) {
      const texto = variante(outra, pai, anterior);
      if (texto) paragrafo(`(${texto})`);
    }
    pai = feito.no;
    no = filho;
  }
  fecharLinha();
  return { fen: makeFen(inicial.toSetup()), nos, blocos };
}
