import { open } from 'node:fs/promises';
import { zstdDecompressSync } from 'node:zlib';

/** O arquivo é uma sequência de blocos: 12 bytes com o tamanho e depois um quadro zstd. */
export async function* ler(caminho: string) {
  const arquivo = await open(caminho);
  const cabeca = Buffer.alloc(12);
  let onde = 0;
  let resto = '';
  while ((await arquivo.read(cabeca, 0, 12, onde)).bytesRead === 12) {
    if (cabeca.readUInt32LE(0) !== 0x184d2a50) throw new Error(`Bloco inesperado em ${onde}`);
    const quadro = Buffer.alloc(cabeca.readUInt32LE(8));
    const { bytesRead } = await arquivo.read(quadro, 0, quadro.length, onde + 12);
    // Um pedaço do começo do arquivo também serve: o último bloco, cortado, fica de fora.
    if (bytesRead < quadro.length) break;
    onde += 12 + quadro.length;
    // A base é ASCII: cortar um bloco no meio da linha não quebra letra nenhuma.
    const partes = (resto + zstdDecompressSync(quadro).toString('latin1')).split('\n');
    resto = partes.pop() ?? '';
    yield* partes;
  }
  await arquivo.close();
}
