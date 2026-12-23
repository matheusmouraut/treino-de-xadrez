/**
 * Confere os lances de um livro no Stockfish e lista os que perdem mais.
 * Uso: node calibracao/livro.ts <id> <saida.json> [nós por posição] [só estas, como 52:51,58:102]
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import type { Livro } from '@xadrez/content';
import { conectarStockfish } from '../src/index.ts';
import { stockfishNoNode } from '../testes/nos.ts';

const OPERARIOS = 12;
type Tarefa = { a: number; no: number; fen: string; lances: string[] };

if (isMainThread) {
  const [id = 'chess-fundamentals', saida = 'livro.json', nos = '60000', so] =
    process.argv.slice(2);
  const livro = JSON.parse(
    readFileSync(new URL(`../../content/src/livros/${id}.json`, import.meta.url), 'utf8'),
  ) as Livro;
  const tarefas: Tarefa[] = livro.arvores.flatMap(({ fen, nos }, a) => {
    const caminhos = new Map<number, string[] | null>([[-1, []]]);
    nos.forEach(([pai, uci], no) => {
      const de = caminhos.get(pai);
      // Depois da vez passada, a posição só ilustra uma ameaça.
      caminhos.set(no, uci === '--' || !de ? null : [...de, uci]);
    });
    return [...caminhos].flatMap(([no, lances]) => (lances ? [{ a, no, fen, lances }] : []));
  });
  if (so) {
    // Cada lance pedido precisa da posição antes e depois dele.
    const pedidas = new Set(
      so.split(',').flatMap((chave) => {
        const [a = 0, no = 0] = chave.split(':').map(Number);
        return [chave, `${a}:${livro.arvores[a]?.nos[no]?.[0] ?? -1}`];
      }),
    );
    tarefas.splice(0, Infinity, ...tarefas.filter(({ a, no }) => pedidas.has(`${a}:${no}`)));
  }
  const feitas: unknown[] = [];
  const total = tarefas.length;
  // Posição já conferida em outra rodada não volta ao motor.
  type Feita = Tarefa & { avaliacao: unknown };
  const chaveDe = (t: Tarefa) => `${t.fen} ${t.lances.join(' ')}`;
  const antes = new Map(
    existsSync(saida)
      ? (JSON.parse(readFileSync(saida, 'utf8')) as Feita[]).map((f) => [chaveDe(f), f.avaliacao])
      : [],
  );
  for (const t of tarefas.splice(0)) {
    const avaliacao = antes.get(chaveDe(t));
    if (avaliacao) feitas.push({ ...t, avaliacao });
    else tarefas.push(t);
  }
  console.log(`${tarefas.length} posições novas de ${total}`);
  const abrir = () => {
    let atual: Tarefa | undefined;
    const operario = new Worker(new URL(import.meta.url), { workerData: Number(nos) });
    const dar = () => {
      atual = tarefas.pop();
      if (atual) operario.postMessage(atual);
      else void operario.terminate();
    };
    const guardar = (feita: unknown) => {
      feitas.push(feita);
      if (feitas.length === total) writeFileSync(saida, JSON.stringify(feitas));
    };
    // O motor recusa algumas posições e derruba o trabalhador: segue com outro.
    operario.on('error', () => {
      console.log('O motor recusou', JSON.stringify(atual));
      guardar({ ...atual, avaliacao: [] });
      abrir();
    });
    operario.on('message', (feita) => {
      guardar(feita);
      dar();
    });
    dar();
  };
  for (let i = 0; i < OPERARIOS; i++) abrir();
} else if (workerData) {
  const motor = conectarStockfish(stockfishNoNode());
  parentPort?.on('message', async ({ a, no, fen, lances }: Tarefa) => {
    const avaliacao = await (
      await motor
    ).analisar({
      fenInicial: fen,
      lances,
      linhas: 1,
      tetoMs: 60_000,
      profundidade: 22,
      nos: workerData as number,
    });
    parentPort?.postMessage({ a, no, fen, lances, avaliacao });
  });
}
