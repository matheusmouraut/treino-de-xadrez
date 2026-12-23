/**
 * Ciclos: o mesmo conjunto de posições repetido em voltas cada vez mais rápidas. A meta sai da
 * volta anterior da própria pessoa, nunca de uma tabela.
 */
export type Feito = { certo: boolean; ms: number };
export type Volta = { feitos: Feito[]; /** Última posição feita. */ quando: number };

export const VOLTAS = 5;
/** Cada volta tenta gastar 70% do tempo da anterior. */
const RITMO = 0.7;
/** Ninguém precisa jogar mais rápido que isto. É o mesmo limite do acerto fácil na revisão. */
const MINIMO_POR_LANCE = 4000;
/** Quem larga o aparelho no meio de uma posição não estraga a medida da volta. */
const TETO_POR_POSICAO = 300_000;

export const certosDa = (volta: Volta): number => volta.feitos.filter((f) => f.certo).length;
export const tempoDa = (volta: Volta): number => volta.feitos.reduce((n, f) => n + f.ms, 0);

export type EstadoDoCiclo = {
  /** Voltas completas. */
  completas: Volta[];
  /** A volta em andamento, ou nulo entre uma e outra. */
  aberta: Volta | null;
  /** Número da volta que a pessoa faz agora, de 1 a `VOLTAS`. Nulo quando o ciclo terminou. */
  numero: number | null;
  /** Índice da próxima posição. */
  proxima: number;
};

export function estadoDoCiclo(voltas: readonly Volta[], total: number): EstadoDoCiclo {
  const completas = voltas.filter((v) => v.feitos.length >= total);
  const aberta = voltas.find((v) => v.feitos.length < total) ?? null;
  return {
    completas,
    aberta,
    numero: completas.length < VOLTAS ? completas.length + 1 : null,
    proxima: aberta?.feitos.length ?? 0,
  };
}

/** Acrescenta uma posição feita: na volta aberta ou no começo da seguinte. */
export function anotar(voltas: readonly Volta[], total: number, feito: Feito, agora: number) {
  const { aberta, numero, completas } = estadoDoCiclo(voltas, total);
  if (numero === null) return [...voltas];
  const novo = { ...feito, ms: Math.min(TETO_POR_POSICAO, Math.max(0, feito.ms)) };
  return [...completas, { feitos: [...(aberta?.feitos ?? []), novo], quando: agora }];
}

/** Tempo a bater depois de `anterior`. `lances` é quanto a pessoa precisa achar no conjunto. */
export const metaDepoisDe = (anterior: Volta, lances: number): number =>
  Math.max(lances * MINIMO_POR_LANCE, Math.round(tempoDa(anterior) * RITMO));

export type Balanco = 'referencia' | 'cumprida' | 'apressada' | 'lenta';

/** Correr e errar mais não vale: a meta pede o tempo e pelo menos os mesmos acertos. */
export function balancoDa(volta: Volta, anterior: Volta | undefined, lances: number): Balanco {
  if (!anterior) return 'referencia';
  if (tempoDa(volta) > metaDepoisDe(anterior, lances)) return 'lenta';
  return certosDa(volta) >= certosDa(anterior) ? 'cumprida' : 'apressada';
}
