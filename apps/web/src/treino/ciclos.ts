import { type Exercicio, lancesDaPessoa } from '@xadrez/core';
import { anotar, estadoDoCiclo } from '@xadrez/srs';
import { banco, type Ciclo } from '../dados/banco.ts';
import { concluir, escolherParaCiclo, type Resultado } from './dados.ts';

export const TAMANHOS = [20, 40, 80] as const;

/** O mais recente, terminado ou não. Só um fica aberto por vez. */
export const cicloAtual = async (): Promise<Ciclo | null> =>
  (await banco.ciclos.orderBy('criado').last()) ?? null;

export const estadoDe = (c: Ciclo) => {
  const estado = estadoDoCiclo(c.voltas, c.exercicios.length);
  return { ...estado, ativo: !c.encerrado && estado.numero !== null };
};

export const lancesDo = (c: Ciclo) =>
  c.exercicios.reduce((n, exercicio) => n + lancesDaPessoa(exercicio), 0);

export async function criarCiclo(tamanho: number) {
  const exercicios = await escolherParaCiclo(tamanho);
  await banco.transaction('rw', banco.ciclos, async () => {
    const atual = await cicloAtual();
    if (atual && estadoDe(atual).ativo) return;
    const criado = Date.now();
    await banco.ciclos.add({ id: crypto.randomUUID(), criado, exercicios, voltas: [] });
  });
}

export const encerrarCiclo = (id: string) => banco.ciclos.update(id, { encerrado: true });

/**
 * Grava uma posição da volta. A primeira volta é tática nova e conta no mapa. Nas outras a
 * pessoa já viu a resposta: elas medem memória, não a habilidade.
 */
export async function concluirNoCiclo(id: string, exercicio: Exercicio, resultado: Resultado) {
  const primeira = await banco.transaction('rw', banco.ciclos, async () => {
    const ciclo = await banco.ciclos.get(id);
    if (!ciclo) return false;
    const { numero } = estadoDe(ciclo);
    const certo = resultado.acertou && resultado.dicas === 0;
    const voltas = anotar(
      ciclo.voltas,
      ciclo.exercicios.length,
      { certo, ms: resultado.ms },
      Date.now(),
    );
    await banco.ciclos.put({ ...ciclo, voltas });
    return numero === 1;
  });
  await concluir(exercicio, resultado, primeira ? 'misto' : 'ciclo');
}
