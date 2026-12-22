import {
  codificar,
  decodificar,
  ENTRADA_POR_CASA,
  esperanca,
  type LanceProvavel,
  type Partida,
} from '@xadrez/core';
import * as ort from 'onnxruntime-web/wasm';

export type Previsao = {
  /** Lances legais, do mais ao menos provável para uma pessoa do rating pedido. */
  lances: LanceProvavel[];
  /** Pontos que quem tem a vez deve fazer, de 0 a 1. */
  esperado: number;
};

export type Maia = {
  prever: (partida: Partida, rating: number, rival: number) => Promise<Previsao>;
};

/** Carrega o Maia-3. Uma thread só: dispensa isolamento de origem e basta para um lance por vez. */
export async function carregarMaia(modelo: Uint8Array, wasm: ArrayBuffer): Promise<Maia> {
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmBinary = wasm;
  const sessao = await ort.InferenceSession.create(modelo, {
    executionProviders: ['wasm'],
    graphOptimizationLevel: 'all',
  });
  return {
    async prever(partida, rating, rival) {
      const saida = await sessao.run({
        casas: new ort.Tensor('float32', codificar(partida.posicoes), [1, 64, ENTRADA_POR_CASA]),
        rating: new ort.Tensor('float32', [rating], [1]),
        rating_rival: new ort.Tensor('float32', [rival], [1]),
      });
      const { lances, resultado } = saida;
      if (!lances || !resultado) throw new Error('O modelo respondeu sem lances ou sem resultado');
      return {
        lances: decodificar(partida.posicao, lances.data as Float32Array),
        esperado: esperanca(resultado.data as Float32Array),
      };
    },
  };
}
