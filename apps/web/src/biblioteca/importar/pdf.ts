import { getDocument, GlobalWorkerOptions, PasswordException } from 'pdfjs-dist';
import trabalhador from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { ErroDeArquivo } from './erro.ts';
import { montarTexto, type Parte } from './montar.ts';

GlobalWorkerOptions.workerSrc = trabalhador;
const POR_SECAO = 10;

type Pedaco = { str: string; hasEOL: boolean; transform: number[]; height: number };

/** Junta as linhas da página em parágrafos, pelo espaço entre elas. */
export function paragrafosDa(pedacos: readonly Pedaco[]): string[] {
  const linhas: { texto: string; y: number; alto: number }[] = [];
  let nova = true;
  for (const { str, hasEOL, transform, height } of pedacos) {
    const y = transform[5] ?? 0;
    const ultima = linhas.at(-1);
    if (nova || !ultima) linhas.push({ texto: str, y, alto: height });
    else {
      ultima.texto += str;
      ultima.alto = Math.max(ultima.alto, height);
    }
    nova = hasEOL;
  }
  const paragrafos: string[] = [];
  let anterior: (typeof linhas)[number] | undefined;
  for (const linha of linhas) {
    if (!linha.texto.trim()) continue;
    const espaco = anterior ? Math.abs(anterior.y - linha.y) : Infinity;
    const junto = anterior && espaco < Math.max(anterior.alto, linha.alto) * 1.7;
    if (junto) {
      const antes = paragrafos.pop() ?? '';
      // Palavra cortada no fim da linha volta a ser uma só.
      paragrafos.push(
        /\p{Ll}-$/u.test(antes) && /^\p{Ll}/u.test(linha.texto)
          ? antes.slice(0, -1) + linha.texto
          : `${antes} ${linha.texto}`,
      );
    } else paragrafos.push(linha.texto);
    anterior = linha;
  }
  return paragrafos;
}

export async function lerPdf(dados: Uint8Array<ArrayBuffer>) {
  const abrindo = getDocument({ data: dados, enableXfa: false });
  try {
    const doc = await abrindo.promise;
    const partes: Parte[] = [];
    for (let numero = 1; numero <= doc.numPages; numero++) {
      const pagina = await doc.getPage(numero);
      const { items } = await pagina.getTextContent();
      const blocos = paragrafosDa(items.filter((i) => 'str' in i)).map((texto) => ({
        t: 'p' as const,
        texto,
        pagina: numero,
      }));
      pagina.cleanup();
      if ((numero - 1) % POR_SECAO === 0) {
        const ate = Math.min(doc.numPages, numero + POR_SECAO - 1);
        partes.push({
          titulo: ate === numero ? `Página ${numero}` : `Páginas ${numero} a ${ate}`,
          blocos: [],
        });
      }
      partes.at(-1)?.blocos.push(...blocos);
    }
    const { info } = await doc.getMetadata();
    const titulo = 'Title' in info && typeof info.Title === 'string' ? info.Title.trim() : '';
    const conteudo = montarTexto(partes);
    if (!conteudo.secoes.length) {
      throw new ErroDeArquivo('Esse PDF é só imagem. Não há texto para ler.');
    }
    return { titulo, conteudo };
  } catch (e) {
    if (e instanceof PasswordException) {
      throw new ErroDeArquivo('Esse PDF pede senha, e não abro arquivo protegido.');
    }
    throw e;
  } finally {
    await abrindo.destroy();
  }
}
