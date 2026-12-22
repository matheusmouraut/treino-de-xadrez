import {
  conectarStockfish,
  type Maia,
  type Motores,
  type Previsao,
  type Stockfish,
} from '@xadrez/motores';
import modelo from '@xadrez/motores/modelo.onnx?url';
import wasmMaia from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import scriptStockfish from 'stockfish/bin/stockfish-19-lite-single.js?url';
import wasmStockfish from 'stockfish/bin/stockfish-19-lite-single.wasm?url';
import { guardar, limparAntigos } from './arquivos.ts';
import type { PedidoMaia } from './maia.worker.ts';

type SemId<T> = T extends { id: number } ? Omit<T, 'id'> : never;

async function abrirMaia(): Promise<Maia> {
  const trabalhador = new Worker(new URL('./maia.worker.ts', import.meta.url), { type: 'module' });
  const espera = new Map<number, { ok: (r: unknown) => void; falha: (e: Error) => void }>();
  let proximo = 0;
  trabalhador.addEventListener(
    'message',
    ({ data }: MessageEvent<{ id: number; resultado?: unknown; erro?: string }>) => {
      const quem = espera.get(data.id);
      espera.delete(data.id);
      if (data.erro) quem?.falha(new Error(data.erro));
      else quem?.ok(data.resultado);
    },
  );
  trabalhador.addEventListener('error', (evento) => {
    for (const { falha } of espera.values()) falha(new Error(evento.message || 'Maia parou'));
    espera.clear();
  });
  const pedir = (pedido: SemId<PedidoMaia>) =>
    new Promise<unknown>((ok, falha) => {
      const id = proximo++;
      espera.set(id, { ok, falha });
      trabalhador.postMessage({ ...pedido, id });
    });
  try {
    await pedir({ tipo: 'preparar' });
  } catch (erro) {
    trabalhador.terminate();
    throw erro;
  }
  return {
    prever: (partida, rating, rival) =>
      pedir({
        tipo: 'prever',
        fen: partida.fenInicial,
        lances: partida.lances.map((l) => l.uci),
        rating,
        rival,
      }) as Promise<Previsao>,
  };
}

async function abrirStockfish(): Promise<Stockfish> {
  const [script] = await Promise.all([guardar(scriptStockfish), guardar(wasmStockfish)]);
  // O motor lê o endereço do .wasm depois do #. Um worker vindo do cache perde esse trecho, por
  // isso o script abre a partir de um blob.
  const local = URL.createObjectURL(new Blob([await script.text()], { type: 'text/javascript' }));
  const wasm = encodeURIComponent(new URL(wasmStockfish, location.href).href);
  const trabalhador = new Worker(`${local}#${wasm}`);
  try {
    return await conectarStockfish({
      enviar: (linha) => trabalhador.postMessage(linha),
      aoReceber: (receber) =>
        trabalhador.addEventListener('message', ({ data }: MessageEvent<string>) => receber(data)),
    });
  } catch (erro) {
    trabalhador.terminate();
    throw erro;
  }
}

/** Abre uma vez e reaproveita. Se falhar, a próxima chamada tenta de novo. */
function umaVez<T>(abrir: () => Promise<T>): () => Promise<T> {
  let aberto: Promise<T> | null = null;
  return () => {
    aberto ??= abrir().catch((erro: unknown) => {
      aberto = null;
      throw erro;
    });
    return aberto;
  };
}

export const motores: Motores = { maia: umaVez(abrirMaia), stockfish: umaVez(abrirStockfish) };

void limparAntigos([modelo, wasmMaia, scriptStockfish, wasmStockfish]);
