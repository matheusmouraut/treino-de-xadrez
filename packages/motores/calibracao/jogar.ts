/** Trabalhador do torneio: recebe um confronto, joga e devolve o resultado. */
import { parentPort } from 'node:worker_threads';
import { personagemPorId } from '@xadrez/content';
import { type Motor, nivelStockfish, Partida, pontos } from '@xadrez/core';
import { conectarStockfish, decidirLance, type Motores } from '../src/index.ts';
import { maiaNoNode, stockfishNoNode } from '../testes/nos.ts';

export type Jogador = {
  nome: string;
  rating: number;
  personagem?: string;
  ancora?: boolean;
  /** Configuração em teste, no lugar da tabela. */
  motor?: Motor;
  /** Força já medida em outra etapa. Não muda no ajuste. */
  fixo?: number;
};
export type Confronto = { brancas: Jogador; pretas: Jogador };
export type Placar = Confronto & { pontosBrancas: number; motivo: string; lances: number };

const ABERTURA = 6;
const LIMITE = 300;

const maia = maiaNoNode();
const stockfish = conectarStockfish(stockfishNoNode());
const motores: Motores = { maia: () => maia, stockfish: () => stockfish };

async function lanceDe(jogador: Jogador, partida: Partida): Promise<string> {
  if (jogador.ancora) {
    // Âncora: Stockfish com o UCI_Elo pedido, também abaixo do teto do Maia.
    const resposta = await (
      await stockfish
    ).escolher({
      fenInicial: partida.fenInicial,
      lances: partida.lances.map((l) => l.uci),
      elo: jogador.rating,
      profundidade: Math.floor(nivelStockfish(jogador.rating)) + 2,
    });
    return resposta.lance;
  }
  const personagem = (jogador.personagem && personagemPorId(jogador.personagem)) || null;
  const { uci } = await decidirLance({
    partida,
    rating: jogador.rating,
    personagem,
    motores,
    acaso: Math.random,
    ...(jogador.motor && { motor: jogador.motor }),
  });
  return uci;
}

parentPort?.on('message', async ({ brancas, pretas }: Confronto) => {
  let partida = Partida.nova();
  const abre = { nome: 'abertura', rating: 1500 };
  const comRepertorio = brancas.personagem ?? pretas.personagem;
  let fim = partida.fim();
  while (!fim && partida.lances.length < LIMITE) {
    // Lances iniciais variados, para o mesmo confronto não repetir a partida.
    const sorteada = !comRepertorio && partida.lances.length < ABERTURA;
    const jogador = sorteada ? abre : partida.vez === 'white' ? brancas : pretas;
    partida = partida.jogar(await lanceDe(jogador, partida));
    fim = partida.fim();
  }
  const placar: Placar = {
    brancas,
    pretas,
    pontosBrancas: fim ? pontos(fim.resultado, 'white') : 0.5,
    motivo: fim?.motivo ?? 'limite de lances',
    lances: partida.lances.length,
  };
  parentPort?.postMessage(placar);
});
