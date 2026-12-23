import { ErroDeArquivo } from './erro.ts';
import { montarTexto, type Parte } from './montar.ts';
import { abrirZip } from './zip.ts';

/** Só o texto é lido. O DOMParser não roda script nem busca nada na internet. */
const abrirXml = (texto: string, tipo: DOMParserSupportedType) =>
  new DOMParser().parseFromString(texto, tipo);
const porNome = (raiz: Document | Element, nome: string) => [
  ...raiz.getElementsByTagNameNS('*', nome),
];
const FOLHAS = 'h1, h2, h3, h4, p, li, blockquote, pre, dt, dd, figcaption, td';

export async function lerEpub(dados: Uint8Array<ArrayBuffer>) {
  const zip = abrirZip(dados);
  const recipiente = await zip.ler('META-INF/container.xml');
  const caminho =
    recipiente &&
    porNome(abrirXml(recipiente, 'application/xml'), 'rootfile')[0]?.getAttribute('full-path');
  const pacote = caminho && (await zip.ler(caminho));
  if (!pacote) throw new ErroDeArquivo('Esse EPUB não tem o índice que diz a ordem dos capítulos.');
  // Fonte embaralhada também aparece aqui. Só a proteção de conteúdo impede a leitura.
  if (zip.nomes.includes('META-INF/rights.xml') || zip.nomes.includes('META-INF/license.lcpl')) {
    throw new ErroDeArquivo('Esse EPUB tem proteção contra cópia, e não abro livro protegido.');
  }
  const doc = abrirXml(pacote, 'application/xml');
  const itens = new Map(
    porNome(doc, 'item').map((i) => [i.getAttribute('id'), i.getAttribute('href') ?? '']),
  );
  const base = `https://livro/${caminho}`;
  const partes: Parte[] = [];
  for (const [i, ref] of porNome(doc, 'itemref').entries()) {
    const href = itens.get(ref.getAttribute('idref'));
    if (!href) continue;
    const arquivo = decodeURIComponent(new URL(href, base).pathname.slice(1));
    const html = await zip.ler(arquivo);
    if (!html) continue;
    const corpo = abrirXml(html, 'text/html').body;
    const blocos = [...corpo.querySelectorAll(FOLHAS)]
      // O item de fora repetiria o texto dos de dentro.
      .filter((e) => !e.querySelector(FOLHAS))
      .map((e) => ({
        t: /^h\d$/i.test(e.tagName) ? ('titulo' as const) : ('p' as const),
        texto: e.textContent ?? '',
        pagina: i + 1,
      }));
    const titulo = blocos.find((b) => b.t === 'titulo' && b.texto.trim())?.texto ?? '';
    partes.push({ titulo, blocos });
  }
  const conteudo = montarTexto(partes);
  if (!conteudo.secoes.length) throw new ErroDeArquivo('Não achei texto nesse EPUB.');
  return { titulo: porNome(doc, 'title')[0]?.textContent?.trim() ?? '', conteudo };
}
