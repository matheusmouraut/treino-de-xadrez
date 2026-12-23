import type { Color } from 'chessops/types';
import { type Fim, type Motivo, Partida } from './partida.ts';
import type { Sala } from './sala.ts';

/** O que a Board API do Lichess manda no fluxo de uma partida. Só os campos usados. */
export type EstadoLichess = {
  moves: string;
  wtime: number;
  btime: number;
  status: string;
  winner?: Color;
  wdraw?: boolean;
  bdraw?: boolean;
};
type Jogador = { id?: string | null; name?: string | null; rating?: number | null };
export type CompletaLichess = {
  id: string;
  variant: { key: string };
  clock?: { initial: number; increment: number } | null;
  white: Jogador;
  black: Jogador;
  state: EstadoLichess;
};

const EM_CURSO = new Set(['created', 'started']);
const MOTIVOS: Record<string, Motivo> = {
  mate: 'mate',
  resign: 'desistência',
  stalemate: 'afogamento',
  outoftime: 'tempo',
};

function fimDe({ status, winner }: EstadoLichess, partida: Partida): Fim | null {
  if (EM_CURSO.has(status)) return null;
  const resultado = !winner ? '1/2-1/2' : winner === 'white' ? '1-0' : '0-1';
  const doTabuleiro = partida.fim();
  const motivo = doTabuleiro?.resultado === resultado ? doTabuleiro.motivo : MOTIVOS[status];
  return { resultado, motivo: motivo ?? 'não informado' };
}

/** Partida do Lichess no formato das nossas salas, para usar o mesmo tabuleiro e o mesmo controle. */
export function salaDoLichess(
  jogo: CompletaLichess,
  estado: EstadoLichess,
  versao: number,
  agora: number,
): Sala {
  const partida = Partida.deLances(estado.moves.split(' ').filter(Boolean));
  const fim = fimDe(estado, partida);
  const nome = ({ name }: Jogador) => name ?? 'Anônimo';
  return {
    id: jogo.id,
    ritmo: { base: jogo.clock?.initial ?? 0, acrescimo: jogo.clock?.increment ?? 0 },
    jogadores: { white: jogo.white.id ?? 'white', black: jogo.black.id ?? 'black' },
    nomes: { white: nome(jogo.white), black: nome(jogo.black) },
    lances: partida.ucis,
    restante: { white: estado.wtime, black: estado.btime },
    // Os tempos valem para o momento em que o aviso saiu, já com o que foi gasto.
    desde: !fim && partida.lances.length >= 2 ? agora : null,
    empate: fim ? null : estado.wdraw ? 'white' : estado.bdraw ? 'black' : null,
    revanche: [],
    proxima: null,
    fim,
    versao,
  };
}
