import {
  type EventoGravado,
  type Exercicio,
  forcaInicial,
  lerSondagem,
  proximaPergunta,
  respostasEmAberto,
  type Sondada,
  sondagensDe,
} from '@xadrez/core';
import { banco, gravarEvento } from '../dados/banco.ts';
import { escolherParaSondagem, forcaTatica } from './dados.ts';

export type Pergunta = { exercicio: Exercicio; habilidade: Sondada; numero: number };

/** A próxima posição. Nulo quando a sondagem acabou, e então o resultado já está gravado. */
export async function seguirSondagem(): Promise<Pergunta | null> {
  const eventos = await banco.eventos.toArray();
  const respostas = respostasEmAberto(eventos);
  const { rating: palpite, desvio } = await forcaTatica();
  const proxima = proximaPergunta(palpite, respostas);
  if (proxima) {
    const { habilidade, rating } = proxima;
    const exercicio = await escolherParaSondagem(habilidade, rating);
    if (!exercicio) throw new Error(`Sem posição de ${habilidade}`);
    return { exercicio, habilidade, numero: respostas.length + 1 };
  }
  const lida = lerSondagem(palpite, respostas);
  await gravarEvento({
    tipo: 'sondagem-terminada',
    motivo: sondagensDe(eventos).length ? 'conferencia' : 'descoberta',
    ...lida,
  });
  // Quem já treinou bastante tem uma medida melhor que esta.
  if (lida.desvio < desvio) {
    await banco.tatica.put({ ...forcaInicial(Math.max(400, lida.nivel), lida.desvio), id: 'eu' });
  }
  return null;
}

export const respondidas = (eventos: readonly EventoGravado[]) => respostasEmAberto(eventos).length;
