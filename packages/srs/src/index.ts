import { type Card, createEmptyCard, fsrs, type Grade, Rating } from 'ts-fsrs';

/** Agendamento com FSRS. As datas ficam em milissegundos, para o banco poder ordenar. */
export type Memoria = Omit<Card, 'due' | 'last_review'> & { vence: number; visto: number | null };

export type Resposta = {
  acertou: boolean;
  /** Quantas dicas foram pedidas. */
  dicas: number;
  ms: number;
  /** Lances que a pessoa precisou achar. */
  lances: number;
};

const agenda = fsrs({ request_retention: 0.9, maximum_interval: 365, enable_fuzz: false });

const paraCartao = ({ vence, visto, ...resto }: Memoria): Card => ({
  ...resto,
  due: new Date(vence),
  ...(visto !== null && { last_review: new Date(visto) }),
});
const deCartao = ({ due, last_review, ...resto }: Card): Memoria => ({
  ...resto,
  vence: due.getTime(),
  visto: last_review ? last_review.getTime() : null,
});

export const memoriaNova = (agora: number): Memoria => deCartao(createEmptyCard(new Date(agora)));

/** Erro volta logo. Dica vale como difícil. Só resposta rápida e limpa conta como fácil. */
export function notaDe({ acertou, dicas, ms, lances }: Resposta): Grade {
  if (!acertou) return Rating.Again;
  if (dicas > 0) return Rating.Hard;
  return ms / Math.max(1, lances) < 4000 ? Rating.Easy : Rating.Good;
}

export const rever = (memoria: Memoria, resposta: Resposta, agora: number): Memoria =>
  deCartao(agenda.next(paraCartao(memoria), new Date(agora), notaDe(resposta)).card);

/** Decorado: já resistiu a três semanas sem ver. */
export const decorado = (memoria: Memoria): boolean => memoria.stability >= 21;

export * from './ciclos.ts';
