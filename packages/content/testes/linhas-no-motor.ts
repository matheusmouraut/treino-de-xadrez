import { chance, type Cor, Partida } from '@xadrez/core';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { conectarStockfish, type Stockfish } from '../../motores/src/index.ts';
import { stockfishNoNode } from '../../motores/testes/nos.ts';
import { aberturasDeEstudo } from '../src/estudo.ts';

const NOS = 60_000;

/** Mede cada lance ensinado. Um arquivo de teste por lado, para rodarem ao mesmo tempo. */
export function conferirLado(lado: Cor) {
  const canal = stockfishNoNode();
  let motor: Stockfish;
  beforeAll(async () => {
    motor = await conectarStockfish(canal);
  });
  afterAll(() => canal.encerrar());

  test(`nenhum lance ensinado custa caro: ${lado}`, async () => {
    const guardadas = new Map<string, number>();
    const nota = async (partida: Partida) => {
      const chave = partida.ucis.join(' ');
      const pronta = guardadas.get(chave);
      if (pronta !== undefined) return pronta;
      const [linha] = await motor.analisar({
        fenInicial: partida.fenInicial,
        lances: partida.ucis,
        linhas: 1,
        tetoMs: 8000,
        nos: NOS,
        profundidade: 30,
      });
      const valor = chance(linha?.nota ?? { cp: 0 });
      guardadas.set(chave, valor);
      return valor;
    };
    const ruins = new Set<string>();
    for (const { cor, nome, linhas } of aberturasDeEstudo()) {
      if (cor !== lado) continue;
      for (const linha of linhas) {
        const partida = Partida.deLances(linha.lances);
        for (let i = cor === 'white' ? 0 : 1; i < linha.lances.length; i += 2) {
          const perda = (await nota(partida.ate(i))) + (await nota(partida.ate(i + 1))) - 100;
          if (perda > 8) ruins.add(`${nome}, ${partida.lances[i]?.san}: ${perda.toFixed(1)}`);
        }
      }
    }
    expect([...ruins]).toEqual([]);
  }, 180_000);
}
