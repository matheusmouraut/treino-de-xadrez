/**
 * Galeria de mates: 10 exercícios por padrão, da base do Lichess (CC0). A posição final precisa
 * cumprir a ideia que o app mostra.
 * Uso: node data/mates.ts <lichess_db_puzzle.csv.zst>   (um pedaço do começo do arquivo serve)
 */
import { writeFile } from 'node:fs/promises';
import { attacks, kingAttacks } from 'chessops/attacks';
import type { Chess } from 'chessops/chess';
import type { Role } from 'chessops/types';
import { squareFile, squareRank } from 'chessops/util';
import { lerUci, posicaoDeFen } from '../packages/core/src/index.ts';
import { PADROES_DE_MATE } from '../packages/content/src/mates.ts';
import { ler } from './ler-zst.ts';

const [origem] = process.argv.slice(2);
if (!origem) throw new Error('Informe o arquivo lichess_db_puzzle.csv.zst');

const NO_LICHESS: Record<string, string> = {
  backRankMate: 'ultima-fileira',
  smotheredMate: 'abafado',
  blindSwineMate: 'setima',
  operaMate: 'opera',
  arabianMate: 'arabe',
  cornerMate: 'canto',
  anastasiaMate: 'anastasia',
  hookMate: 'gancho',
  pillsburysMate: 'pillsbury',
  morphysMate: 'morphy',
  bodenMate: 'boden',
  doubleBishopMate: 'dois-bispos',
  epauletteMate: 'dragonas',
  swallowstailMate: 'andorinha',
  dovetailMate: 'pombo',
  killBoxMate: 'caixa',
};

/** Confere a ideia do padrão na posição final. */
function cumpre(padrao: string, p: Chess): boolean {
  const { board } = p;
  const rei = board.kingOf(p.turn) as number;
  const seus = board[p.turn];
  const meus = p.turn === 'white' ? board.black : board.white;
  const xeques = [...p.ctx().checkers];
  const x = xeques[0];
  if (x === undefined || xeques.length !== 1) return false;
  const quem = board.getRole(x) as Role;
  const torreOuDama = quem === 'rook' || quem === 'queen';
  const [cr, fr, cx, fx] = [squareFile(rei), squareRank(rei), squareFile(x), squareRank(x)];
  const encosta = kingAttacks(rei).has(x);
  const naUltima = fr === (p.turn === 'white' ? 0 : 7);
  const canto = (cr === 0 || cr === 7) && (fr === 0 || fr === 7);
  const minhas = (...papeis: Role[]) =>
    [...meus].filter((c) => papeis.includes(board.getRole(c) as Role));
  const alcanca = (de: number, casa: number) => {
    const peca = board.get(de);
    return !!peca && attacks(peca, de, board.occupied).has(casa);
  };
  const defende = (casa: number, ...papeis: Role[]) =>
    minhas(...papeis).filter((c) => c !== casa && alcanca(c, casa));
  const tiraFuga = (...papeis: Role[]) =>
    minhas(...papeis).some(
      (c) => c !== x && [...kingAttacks(rei)].some((f) => !seus.has(f) && alcanca(c, f)),
    );
  const casa = (c: number, f: number) => (c < 0 || c > 7 || f < 0 || f > 7 ? null : c + f * 8);
  const bloqueada = (c: number, f: number) => {
    const onde = casa(c, f);
    return onde !== null && seus.has(onde);
  };
  const cores = new Set(minhas('bishop').map((c) => (squareFile(c) + squareRank(c)) % 2));
  switch (padrao) {
    case 'ultima-fileira':
      return naUltima && torreOuDama && fx === fr;
    case 'abafado':
      return quem === 'knight' && [...kingAttacks(rei)].every((c) => seus.has(c));
    case 'setima': {
      const setima = p.turn === 'white' ? 1 : 6;
      return naUltima && minhas('rook').filter((c) => squareRank(c) === setima).length === 2;
    }
    case 'opera':
      return naUltima && torreOuDama && encosta && fx === fr && defende(x, 'bishop').length > 0;
    case 'arabe':
      return canto && quem === 'rook' && encosta && defende(x, 'knight').length > 0;
    case 'canto':
      return canto && quem === 'knight' && tiraFuga('rook', 'queen');
    case 'anastasia':
      return (cr === 0 || cr === 7) && torreOuDama && cx === cr && tiraFuga('knight');
    case 'gancho':
      return (
        quem === 'rook' &&
        encosta &&
        defende(x, 'knight').some((c) => defende(c, 'pawn').length > 0)
      );
    case 'pillsbury':
      return quem === 'rook' && tiraFuga('bishop');
    case 'morphy':
      return quem === 'bishop' && tiraFuga('rook');
    case 'boden':
      return quem === 'bishop' && cores.size === 2 && tiraFuga('bishop');
    case 'dois-bispos':
      return (
        quem === 'bishop' &&
        cores.size === 2 &&
        tiraFuga('bishop') &&
        (cr % 7 === 0 || fr % 7 === 0)
      );
    case 'dragonas':
      return bloqueada(cr - 1, fr) && bloqueada(cr + 1, fr);
    case 'andorinha': {
      if (quem !== 'queen' || !encosta || (cx !== cr && fx !== fr)) return false;
      const [dc, df] = [cr - cx, fr - fx];
      return dc === 0
        ? bloqueada(cr - 1, fr + df) && bloqueada(cr + 1, fr + df)
        : bloqueada(cr + dc, fr - 1) && bloqueada(cr + dc, fr + 1);
    }
    case 'pombo':
      return (
        quem === 'queen' &&
        encosta &&
        cx !== cr &&
        fx !== fr &&
        [...kingAttacks(rei)].filter((c) => seus.has(c)).length >= 2
      );
    case 'caixa':
      return quem === 'rook' && encosta && defende(x, 'queen').length > 0;
    default:
      return false;
  }
}

type Achado = { texto: string; rating: number };
const achados = new Map<string, Achado[]>(PADROES_DE_MATE.map((p) => [p.id, []]));
for await (const linha of ler(origem)) {
  const [id, fen, lances, rating, desvio, popularidade, vezes, temas = ''] = linha.split(',');
  if (!fen || !lances || Number(desvio) > 110 || Number(popularidade) < 70) continue;
  if (Number(vezes) < 50 || Number(rating) > 2000 || !/mateIn[123]\b/.test(temas)) continue;
  for (const t of temas.split(' ')) {
    const padrao = NO_LICHESS[t];
    if (!padrao || (achados.get(padrao)?.length ?? 0) >= 400) continue;
    const posicao = posicaoDeFen(fen);
    for (const uci of lances.split(' ')) posicao.play(lerUci(posicao, uci));
    if (!posicao.isCheckmate() || !cumpre(padrao, posicao)) continue;
    const tema = temas.includes('mateIn1') ? 'mate-em-1' : 'mate-em-varios';
    achados
      .get(padrao)
      ?.push({ texto: [padrao, id, fen, lances, rating, tema].join('\t'), rating: Number(rating) });
  }
}
const saida: string[] = [];
for (const [padrao, lista] of achados) {
  lista.sort((a, b) => a.rating - b.rating);
  // Dez espalhados do mais fácil ao mais difícil.
  const passo = (lista.length - 1) / 9;
  const dez =
    lista.length < 10 ? lista : Array.from({ length: 10 }, (_, i) => lista[Math.round(i * passo)]);
  console.log(padrao, lista.length, dez.map((a) => a?.rating).join(' '));
  saida.push(...dez.map((a) => a?.texto ?? ''));
}
await writeFile(new URL('../packages/content/mates.tsv', import.meta.url), `${saida.join('\n')}\n`);
