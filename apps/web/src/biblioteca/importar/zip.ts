import { ErroDeArquivo } from './erro.ts';

const FIM = 0x06054b50;
const ENTRADA = 0x02014b50;
/** Quanto um arquivo de dentro pode ocupar aberto. Protege de zip feito para estourar a memória. */
const MAXIMO_ABERTO = 40 * 1024 * 1024;

export type Zip = { nomes: string[]; ler: (nome: string) => Promise<string | null> };

/** Lê o índice do zip e abre um arquivo por vez, com o descompressor do navegador. */
export function abrirZip(dados: Uint8Array<ArrayBuffer>): Zip {
  const visao = new DataView(dados.buffer, dados.byteOffset, dados.byteLength);
  let fim = dados.length - 22;
  while (fim >= 0 && visao.getUint32(fim, true) !== FIM) fim--;
  if (fim < 0) throw new ErroDeArquivo('O arquivo não abriu. Ele pode estar com defeito.');
  const entradas = new Map<string, { metodo: number; tamanho: number; onde: number }>();
  let p = visao.getUint32(fim + 16, true);
  for (let i = visao.getUint16(fim + 10, true); i > 0; i--) {
    if (p + 46 > dados.length || visao.getUint32(p, true) !== ENTRADA) break;
    const nome = visao.getUint16(p + 28, true);
    entradas.set(new TextDecoder().decode(dados.subarray(p + 46, p + 46 + nome)), {
      metodo: visao.getUint16(p + 10, true),
      tamanho: visao.getUint32(p + 20, true),
      onde: visao.getUint32(p + 42, true),
    });
    p += 46 + nome + visao.getUint16(p + 30, true) + visao.getUint16(p + 32, true);
  }
  const ler = async (nome: string): Promise<string | null> => {
    const entrada = entradas.get(nome);
    if (!entrada) return null;
    const { metodo, tamanho, onde } = entrada;
    const comeco = onde + 30 + visao.getUint16(onde + 26, true) + visao.getUint16(onde + 28, true);
    const cru = dados.subarray(comeco, comeco + tamanho);
    if (metodo === 0) return new TextDecoder().decode(cru);
    if (metodo !== 8) throw new ErroDeArquivo('Esse arquivo usa uma compressão que não abro.');
    const leitor = new Blob([cru])
      .stream()
      .pipeThrough(new DecompressionStream('deflate-raw'))
      .getReader();
    const texto = new TextDecoder();
    let saida = '';
    let total = 0;
    for (;;) {
      const { done, value } = await leitor.read();
      if (done) return saida + texto.decode();
      total += value.length;
      if (total > MAXIMO_ABERTO) {
        await leitor.cancel();
        throw new ErroDeArquivo('Um capítulo desse arquivo é grande demais.');
      }
      saida += texto.decode(value, { stream: true });
    }
  };
  return { nomes: [...entradas.keys()], ler };
}
