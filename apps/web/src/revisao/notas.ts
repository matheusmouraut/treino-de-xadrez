import { aberturasDeEstudo, notaDoLance } from '@xadrez/content';
import { linhaEmPortugues, type Partida } from '@xadrez/core';

let conhecidas: Set<string> | undefined;

/** O motivo escrito para um lance de abertura. Só vale quando a partida segue uma linha do curso. */
export function notaDaAbertura(partida: Partida, indice: number): string | undefined {
  if (!conhecidas) {
    conhecidas = new Set();
    for (const { linhas } of aberturasDeEstudo()) {
      for (const { lances } of linhas) {
        lances.forEach((_, i) => conhecidas?.add(lances.slice(0, i + 1).join(' ')));
      }
    }
  }
  const ate = partida.ucis.slice(0, indice + 1);
  const inicial = partida.posicoes[0];
  if (!inicial || !conhecidas.has(ate.join(' '))) return undefined;
  return notaDoLance(linhaEmPortugues(inicial, ate));
}
