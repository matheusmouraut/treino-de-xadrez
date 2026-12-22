import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import type { Canal } from '../src/index.ts';
import { carregarMaia } from '../src/maia.ts';

const exigir = createRequire(import.meta.url);

/** Carrega o Maia no Node, com os mesmos arquivos que vão para o navegador. */
export async function maiaNoNode() {
  const [modelo, wasm] = await Promise.all([
    readFile(new URL('../modelo/maia3-5m.onnx', import.meta.url)),
    readFile(exigir.resolve('onnxruntime-web/ort-wasm-simd-threaded.wasm')),
  ]);
  return carregarMaia(new Uint8Array(modelo), new Uint8Array(wasm).buffer);
}

type MotorNode = { processCommand: (linha: string) => void; terminate: () => void };

export function stockfishNoNode(): Canal & { encerrar: () => void } {
  let receber: (linha: string) => void = () => {};
  const criar = exigir('stockfish') as (qual: string, ouvir: (linha: string) => void) => MotorNode;
  const motor = criar('lite-single', (linha) => receber(linha));
  return {
    enviar: (linha) => motor.processCommand(linha),
    aoReceber: (nova) => (receber = nova),
    encerrar: () => motor.terminate(),
  };
}
