import { parseComment, parsePgn } from 'chessops/pgn';
import type { Color } from 'chessops/types';
import { type Fim, type Motivo, Partida, type Resultado } from './partida.ts';
import type { Ritmo } from './relogio.ts';

/** `amigo` é a partida por link deste app. */
export type Site = 'chess.com' | 'lichess' | 'pgn' | 'amigo';

/** Uma partida terminada, jogada em outro lugar. */
export type PartidaDeFora = {
  id: string;
  site: Site;
  brancas: string;
  pretas: string;
  ratings: Record<Color, number | null>;
  lances: string[];
  /** Tempo de quem jogou depois de cada lance, em ms. Vazio quando algum falta. */
  relogios: number[];
  ritmo: Ritmo | null;
  fim: Fim;
  quando: number;
};

const RESULTADOS = new Set<string>(['1-0', '0-1', '1/2-1/2']);
const numero = (texto: string | undefined) => {
  const n = Number(texto);
  return texto && Number.isFinite(n) && n > 0 ? n : null;
};

/** "600+5" e "600" viram ritmo. Correspondência ("1/86400") não tem relógio corrido. */
export function lerRitmo(texto: string | undefined): Ritmo | null {
  const achado = /^(\d+)(?:\+(\d+))?$/.exec(texto ?? '');
  return achado?.[1] && Number(achado[1]) > 0
    ? { base: Number(achado[1]) * 1000, acrescimo: Number(achado[2] ?? 0) * 1000 }
    : null;
}

/** Joga os lances. Nulo quando algum é ilegal ou a partida não chegou a dois lances de cada. */
function montar(sans: readonly string[]): Partida | null {
  try {
    const partida = sans.reduce((p, san) => p.jogarSan(san), Partida.nova());
    return partida.lances.length >= 4 ? partida : null;
  } catch {
    return null;
  }
}

/** O tabuleiro manda. Sem ele e sem o aviso do site, o motivo fica como não informado. */
function fechar(partida: Partida, resultado: Resultado, informado: Motivo | null): Fim {
  const doTabuleiro = partida.fim();
  // Uma posição repetida três vezes também pode acabar em vitória no tempo.
  const serve = doTabuleiro?.resultado === resultado ? doTabuleiro.motivo : null;
  return { resultado, motivo: serve ?? informado ?? 'não informado' };
}

const DO_LICHESS: Record<string, Motivo> = {
  mate: 'mate',
  resign: 'desistência',
  stalemate: 'afogamento',
  outoftime: 'tempo',
};
type JogadorLichess = { user?: { name?: string }; rating?: number; aiLevel?: number };
type JogoLichess = {
  id: string;
  variant?: string;
  status?: string;
  winner?: Color;
  moves?: string;
  clocks?: number[];
  clock?: { initial: number; increment: number };
  lastMoveAt?: number;
  createdAt: number;
  players: Record<Color, JogadorLichess>;
};
const EM_CURSO = new Set(['created', 'started', 'aborted', 'noStart', 'unknownFinish']);

/** Resposta do Lichess: um JSON por linha. Partida em curso ou de variante é ignorada. */
export function lerLichess(ndjson: string): PartidaDeFora[] {
  return ndjson.split('\n').flatMap((linha): PartidaDeFora[] => {
    if (!linha.trim()) return [];
    const jogo = JSON.parse(linha) as JogoLichess;
    if (jogo.variant !== 'standard' || EM_CURSO.has(jogo.status ?? 'started')) return [];
    const partida = montar((jogo.moves ?? '').split(' '));
    if (!partida) return [];
    const nome = ({ user, aiLevel }: JogadorLichess) =>
      user?.name ?? (aiLevel ? `Stockfish nível ${aiLevel}` : 'Anônimo');
    const resultado = !jogo.winner ? '1/2-1/2' : jogo.winner === 'white' ? '1-0' : '0-1';
    const relogios = (jogo.clocks ?? []).slice(0, partida.lances.length).map((c) => c * 10);
    return [
      {
        id: `lichess-${jogo.id}`,
        site: 'lichess',
        brancas: nome(jogo.players.white),
        pretas: nome(jogo.players.black),
        ratings: {
          white: jogo.players.white.rating ?? null,
          black: jogo.players.black.rating ?? null,
        },
        lances: partida.ucis,
        relogios: jogo.clock && relogios.length === partida.lances.length ? relogios : [],
        ritmo: jogo.clock
          ? { base: jogo.clock.initial * 1000, acrescimo: jogo.clock.increment * 1000 }
          : null,
        fim: fechar(partida, resultado, DO_LICHESS[jogo.status ?? ''] ?? null),
        quando: jogo.lastMoveAt ?? jogo.createdAt,
      },
    ];
  });
}

const DO_CHESSCOM: Record<string, Motivo> = {
  checkmated: 'mate',
  resigned: 'desistência',
  timeout: 'tempo',
  agreed: 'acordo',
  repetition: 'repetição',
  stalemate: 'afogamento',
  insufficient: 'material insuficiente',
  '50move': '50 lances',
};
type JogoChessCom = {
  uuid: string;
  pgn?: string;
  rules: string;
  time_class: string;
  end_time: number;
  white: { username: string; rating: number; result: string };
  black: { username: string; rating: number; result: string };
};

/** Um mês do Chess.com. O arquivo mensal só tem partidas terminadas. Bala fica de fora. */
export function lerChessCom(mes: { games: unknown[] }): PartidaDeFora[] {
  return (mes.games as JogoChessCom[]).flatMap((jogo): PartidaDeFora[] => {
    if (jogo.rules !== 'chess' || jogo.time_class === 'bullet' || !jogo.pgn) return [];
    const [lida] = lerPgn(jogo.pgn);
    if (!lida) return [];
    const motivo = DO_CHESSCOM[jogo.white.result] ?? DO_CHESSCOM[jogo.black.result] ?? null;
    return [
      {
        ...lida,
        id: `chesscom-${jogo.uuid}`,
        site: 'chess.com',
        brancas: jogo.white.username,
        pretas: jogo.black.username,
        ratings: { white: jogo.white.rating, black: jogo.black.rating },
        fim: {
          ...lida.fim,
          motivo: lida.fim.motivo === 'não informado' && motivo ? motivo : lida.fim.motivo,
        },
        quando: jogo.end_time * 1000,
      },
    ];
  });
}

/** Identificador estável pelo conteúdo: importar o mesmo arquivo duas vezes não duplica. */
function impressao(texto: string): string {
  let a = 0x811c9dc5;
  let b = 0x1000193;
  for (let i = 0; i < texto.length; i++) {
    a = Math.imul(a ^ texto.charCodeAt(i), 0x01000193);
    b = Math.imul(b ^ texto.charCodeAt(i), 0x5bd1e995);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

/** Partidas terminadas de um PGN. Ignora variantes, posições montadas e lances ilegais. */
export function lerPgn(texto: string): PartidaDeFora[] {
  return parsePgn(texto).flatMap((jogo): PartidaDeFora[] => {
    const h = (nome: string) => jogo.headers.get(nome);
    const resultado = h('Result') ?? '*';
    const variante = h('Variant');
    if (!RESULTADOS.has(resultado) || h('FEN')) return [];
    if (variante && !/^(standard|chess)$/i.test(variante)) return [];
    const nos = [...jogo.moves.mainline()];
    const partida = montar(nos.map((n) => n.san));
    if (!partida) return [];
    const ritmo = lerRitmo(h('TimeControl'));
    const relogios = nos.flatMap((n) => {
      const s = n.comments?.map((c) => parseComment(c).clock).find((x) => x !== undefined);
      return s === undefined ? [] : [Math.round(s * 1000)];
    });
    const [ano, mes, dia] = (h('UTCDate') ?? h('Date') ?? '').split('.').map(Number);
    const quando = ano && mes && dia ? new Date(ano, mes - 1, dia, 12).getTime() : 0;
    const [brancas, pretas] = [h('White') ?? '?', h('Black') ?? '?'];
    const noTempo = /time forfeit/i.test(h('Termination') ?? '');
    return [
      {
        id: `pgn-${impressao([brancas, pretas, h('Date'), ...partida.ucis].join(' '))}`,
        site: 'pgn',
        brancas,
        pretas,
        ratings: { white: numero(h('WhiteElo')), black: numero(h('BlackElo')) },
        lances: partida.ucis,
        relogios: ritmo && relogios.length === nos.length ? relogios : [],
        ritmo,
        fim: fechar(partida, resultado as Resultado, noTempo ? 'tempo' : null),
        quando,
      },
    ];
  });
}

/** De que lado a pessoa jogou, ou nulo se o nome não está na partida. */
export function corDe(partida: PartidaDeFora, nome: string): Color | null {
  const igual = (outro: string) => outro.trim().toLowerCase() === nome.trim().toLowerCase();
  return igual(partida.brancas) ? 'white' : igual(partida.pretas) ? 'black' : null;
}

/** Nomes que aparecem no arquivo, do mais frequente ao menos. */
export function nomesEm(partidas: readonly PartidaDeFora[]): string[] {
  const vezes = new Map<string, number>();
  for (const p of partidas) {
    for (const nome of [p.brancas, p.pretas]) vezes.set(nome, (vezes.get(nome) ?? 0) + 1);
  }
  return [...vezes].sort((a, b) => b[1] - a[1]).map(([nome]) => nome);
}
