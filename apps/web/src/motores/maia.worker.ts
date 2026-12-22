import { Partida } from '@xadrez/core';
import { carregarMaia, type Maia } from '@xadrez/motores/maia';
import modelo from '@xadrez/motores/modelo.onnx?url';
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { guardar } from './arquivos.ts';

export type PedidoMaia = { id: number } & (
  | { tipo: 'preparar' }
  | { tipo: 'prever'; fen: string; lances: string[]; rating: number; rival: number }
);

let maia: Promise<Maia> | null = null;

function carregar(): Promise<Maia> {
  maia ??= Promise.all([guardar(modelo), guardar(wasm)])
    .then((respostas) => Promise.all(respostas.map((r) => r.arrayBuffer())))
    .then(([a, b]) => carregarMaia(new Uint8Array(a as ArrayBuffer), b as ArrayBuffer))
    .catch((erro: unknown) => {
      maia = null;
      throw erro;
    });
  return maia;
}

addEventListener('message', async ({ data }: MessageEvent<PedidoMaia>) => {
  try {
    const pronto = await carregar();
    const resultado =
      data.tipo === 'prever'
        ? await pronto.prever(Partida.deLances(data.lances, data.fen), data.rating, data.rival)
        : null;
    postMessage({ id: data.id, resultado });
  } catch (erro) {
    postMessage({ id: data.id, erro: String(erro) });
  }
});
