// O carregador do Maia fica em '@xadrez/motores/maia': só o worker precisa dele.
export * from './jogador.ts';
export * from './stockfish.ts';
export type { Maia, Previsao } from './maia.ts';
