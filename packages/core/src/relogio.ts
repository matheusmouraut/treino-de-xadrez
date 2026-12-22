import type { Color } from 'chessops/types';
import { opposite } from 'chessops/util';

/** Tempo inicial e acréscimo por lance, em milissegundos. */
export type Ritmo = { base: number; acrescimo: number };
export type Categoria = 'bala' | 'blitz' | 'rápida' | 'clássica' | 'sem relógio';

/** Mesma conta do Lichess: tempo inicial mais 40 acréscimos. */
export function categoria(ritmo: Ritmo | null): Categoria {
  if (!ritmo) return 'sem relógio';
  const segundos = (ritmo.base + 40 * ritmo.acrescimo) / 1000;
  if (segundos < 180) return 'bala';
  if (segundos < 480) return 'blitz';
  return segundos < 1500 ? 'rápida' : 'clássica';
}

export type Relogio = {
  ritmo: Ritmo;
  restante: Record<Color, number>;
  /** Quem está gastando tempo, e desde quando. Nulo enquanto parado. */
  correndo: { cor: Color; desde: number } | null;
};

export const criarRelogio = (ritmo: Ritmo): Relogio => ({
  ritmo,
  restante: { white: ritmo.base, black: ritmo.base },
  correndo: null,
});

export function restante(relogio: Relogio, cor: Color, agora: number): number {
  const gasto = relogio.correndo?.cor === cor ? agora - relogio.correndo.desde : 0;
  return Math.max(0, relogio.restante[cor] - gasto);
}

export const iniciar = (relogio: Relogio, cor: Color, agora: number): Relogio => ({
  ...relogio,
  correndo: { cor, desde: agora },
});

export function parar(relogio: Relogio, agora: number): Relogio {
  if (!relogio.correndo) return relogio;
  const { cor } = relogio.correndo;
  return {
    ...relogio,
    restante: { ...relogio.restante, [cor]: restante(relogio, cor, agora) },
    correndo: null,
  };
}

/** O lado que estava pensando jogou: soma o acréscimo e passa a vez. */
export function passarVez(relogio: Relogio, agora: number): Relogio {
  if (!relogio.correndo) return relogio;
  const { cor } = relogio.correndo;
  const parado = parar(relogio, agora);
  parado.restante[cor] += relogio.ritmo.acrescimo;
  return iniciar(parado, opposite(cor), agora);
}

/** Quem está sem tempo agora, se alguém. */
export function semTempo(relogio: Relogio, agora: number): Color | null {
  const cor = relogio.correndo?.cor;
  return cor && restante(relogio, cor, agora) <= 0 ? cor : null;
}
