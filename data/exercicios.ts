/**
 * Escolhe 50 mil exercícios da base do Lichess (CC0) e grava um arquivo por faixa de rating.
 * Uso: node data/exercicios.ts <lichess_db_puzzle.csv.zst>
 */
import { mkdir, open, writeFile } from 'node:fs/promises';
import { zstdDecompressSync } from 'node:zlib';

const [origem] = process.argv.slice(2);
if (!origem) throw new Error('Informe o arquivo lichess_db_puzzle.csv.zst');

const TEMAS: Record<string, string> = {
  mateIn1: 'mate-em-1',
  mateIn2: 'mate-em-varios',
  mateIn3: 'mate-em-varios',
  mateIn4: 'mate-em-varios',
  fork: 'garfo',
  pin: 'linha',
  skewer: 'linha',
  discoveredAttack: 'descoberto',
  trappedPiece: 'presa',
  hangingPiece: 'peca-de-graca',
  backRankMate: 'ultima-fileira',
  smotheredMate: 'mate-abafado',
  attackingF2F7: 'ataque-f7',
  defensiveMove: 'defesa',
  pawnEndgame: 'final-de-peoes',
  rookEndgame: 'final-com-pecas',
  bishopEndgame: 'final-com-pecas',
  knightEndgame: 'final-com-pecas',
  queenEndgame: 'final-com-pecas',
  promotion: 'promocao',
};
const FAIXAS = Array.from({ length: 24 }, (_, i) => 400 + i * 100);
const TOTAL = 50_000;
const POR_FAIXA = Math.ceil(TOTAL / FAIXAS.length);

type Linha = { texto: string; temas: string[]; nota: number };
const faixas = new Map<number, Linha[]>(FAIXAS.map((f) => [f, []]));

/** O arquivo é uma sequência de blocos: 12 bytes com o tamanho e depois um quadro zstd. */
async function* ler(caminho: string) {
  const arquivo = await open(caminho);
  const cabeca = Buffer.alloc(12);
  let onde = 0;
  let resto = '';
  while ((await arquivo.read(cabeca, 0, 12, onde)).bytesRead === 12) {
    if (cabeca.readUInt32LE(0) !== 0x184d2a50) throw new Error(`Bloco inesperado em ${onde}`);
    const quadro = Buffer.alloc(cabeca.readUInt32LE(8));
    await arquivo.read(quadro, 0, quadro.length, onde + 12);
    onde += 12 + quadro.length;
    // A base é ASCII: cortar um bloco no meio da linha não quebra letra nenhuma.
    const partes = (resto + zstdDecompressSync(quadro).toString('latin1')).split('\n');
    resto = partes.pop() ?? '';
    yield* partes;
  }
  await arquivo.close();
}

for await (const linha of ler(origem)) {
  const [id, fen, lances, rating, desvio, popularidade, vezes, temas] = linha.split(',');
  const faixa = faixas.get(Math.floor(Number(rating) / 100) * 100);
  if (!faixa || Number(desvio) > 100 || Number(popularidade) < 80 || Number(vezes) < 100) continue;
  const nossos = [...new Set((temas ?? '').split(' ').flatMap((t) => TEMAS[t] ?? []))];
  if (!nossos.length) continue;
  const texto = [id, fen, lances, rating, nossos.join(',')].join('\t');
  // A ordem sai do próprio identificador: rodar de novo dá o mesmo resultado.
  let nota = 0;
  for (const c of id ?? '') nota = (Math.imul(nota, 31) + c.charCodeAt(0)) >>> 0;
  faixa.push({ texto, temas: nossos, nota: Math.imul(nota, 2654435761) >>> 0 });
}

const pasta = new URL('../packages/content/exercicios/', import.meta.url);
await mkdir(pasta, { recursive: true });
let total = 0;
let falta = TOTAL;
// Faixas com menos exercícios primeiro: as cheias completam o que faltar.
const emOrdem = [...faixas].sort((a, b) => a[1].length - b[1].length);
for (const [k, [faixa, todas]] of emOrdem.entries()) {
  const cota = Math.min(todas.length, Math.ceil(falta / (emOrdem.length - k)));
  todas.sort((a, b) => a.nota - b.nota);
  // Rodízio por tema, para os raros não sumirem.
  const porTema = new Map<string, Linha[]>();
  for (const l of todas)
    for (const t of l.temas)
      porTema.set(
        t,
        [...(porTema.get(t) ?? [])].concat(
          porTema.has(t) && (porTema.get(t)?.length ?? 0) >= POR_FAIXA * 2 ? [] : [l],
        ),
      );
  const escolhidas = new Set<string>();
  const filas = [...porTema.values()];
  for (let i = 0; escolhidas.size < cota && i < todas.length; i++) {
    for (const fila of filas)
      if (fila[i] && escolhidas.size < cota) escolhidas.add((fila[i] as Linha).texto);
  }
  falta -= escolhidas.size;
  total += escolhidas.size;
  await writeFile(new URL(`${faixa}.tsv`, pasta), `${[...escolhidas].join('\n')}\n`);
  console.log(faixa, todas.length, escolhidas.size);
}
console.log('total', total);
