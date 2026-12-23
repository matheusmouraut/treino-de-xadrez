/**
 * Lista os lances de um livro que pioram muito a posição, segundo o que `livro.ts` gravou.
 * Uso: node calibracao/piora.ts <id> <avaliações.json> [avaliações mais fundas.json]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { type Avaliacao, chance } from '@xadrez/core';

/** Queda na chance de ganhar, de 0 a 100. */
const RASO = 18;
const FUNDO = 14;
type Feita = { fen: string; lances: string[]; avaliacao: Avaliacao };

const [id = '', raso = '', fundo] = process.argv.slice(2);
const ler = (caminho: string) => {
  const feitas = JSON.parse(readFileSync(caminho, 'utf8')) as Feita[];
  const de = new Map(feitas.map((f) => [`${f.fen}|${f.lances.join(' ')}`, f.avaliacao[0]]));
  /** Quanto o último lance do caminho perdeu. Nulo sem as duas avaliações. */
  const perda = (fen: string, lances: string[]) => {
    const antes = de.get(`${fen}|${lances.slice(0, -1).join(' ')}`);
    const depois = de.get(`${fen}|${lances.join(' ')}`);
    return antes && depois ? chance(antes.nota) - (100 - chance(depois.nota)) : null;
  };
  return { feitas, perda };
};
const primeira = ler(raso);
const segunda = fundo ? ler(fundo) : null;
const piores = primeira.feitas.flatMap(({ fen, lances }) => {
  if (!lances.length || (primeira.perda(fen, lances) ?? 0) < RASO) return [];
  const confirmada = segunda?.perda(fen, lances) ?? null;
  return confirmada === null || confirmada >= FUNDO ? [`${fen}|${lances.join(' ')}`] : [];
});
writeFileSync(
  new URL(`../../../data/livros/${id}/piora.txt`, import.meta.url),
  `${piores.sort().join('\n')}\n`,
);
console.log(`${piores.length} lances`);
