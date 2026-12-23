/** Lê o HTML do Project Gutenberg e devolve a sequência de blocos do livro. */
export type Bruto =
  | { tipo: 'titulo' | 'p'; texto: string; pagina: number }
  | { tipo: 'diagrama'; numero: number; pagina: number }
  | { tipo: 'lances'; numero: number; brancas: string; pretas: string; pagina: number };

const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', nbsp: ' ', quot: '"' };
const limpar = (html: string) =>
  html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<a [^>]*href="#page\d+"[^>]*>([^<]*)<\/a>/g, '$1')
    .replace(/<\/?(i|b)>/g, '*')
    .replace(/<sup>[\s\S]*?(\d+)[\s\S]*?<\/sup>/g, '^$1^')
    .replace(/<br\s*\/?>/g, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&(\w+);/g, (tudo, nome: string) => ENTIDADES[nome] ?? tudo)
    .replace(/[\u00a0\s]+/g, ' ')
    .replace(/\u00d7/g, 'x')
    .replace(/ [\u2013\u2212\u2010\u2011-] /g, ' - ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\*\*/g, '')
    .trim();

export function lerHtml(html: string): Bruto[] {
  const inicio = html.indexOf('<a id="page3"');
  const fim = html.search(/<(section|footer|div)[^>]*pg-footer|\*\*\* END OF THE/);
  if (inicio < 0 || fim < 0) throw new Error('Não achei o começo ou o fim do livro');
  const corpo = html.slice(html.lastIndexOf('<p>', inicio), fim);
  const blocos: Bruto[] = [];
  let pagina = 3;
  const PARTE = /<(p|h2|h3|h4|table|blockquote|div)\b([^>]*)>([\s\S]*?)<\/\1>|<a id="page(\d+)"/g;
  for (const [, marca, atributos = '', dentro = '', solta] of corpo.matchAll(PARTE)) {
    if (solta) {
      pagina = Number(solta);
      continue;
    }
    const paginas = [...dentro.matchAll(/<a id="page(\d+)"/g)].map((m) => Number(m[1]));
    // Uma quebra logo no começo já é da página nova.
    if (paginas[0] && limpar(dentro.slice(0, dentro.indexOf('<a id="page'))) === '')
      pagina = paginas[0];
    const sem = dentro.replace(/<span class="pagenum">[\s\S]*?<\/span>/g, ' ');
    if (marca === 'table') {
      for (const [, linha = ''] of sem.matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
        const celulas = [...linha.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) =>
          limpar(c[1] ?? ''),
        );
        const texto = celulas.filter(Boolean);
        const lido = /^(\d+)\. ?(.*)$/.exec(texto[0] ?? '');
        if (!lido) {
          if (texto.length) blocos.push({ tipo: 'p', texto: texto.join(' '), pagina });
          continue;
        }
        const brancas = /^\.{2,}/.test(lido[2] ?? '') ? '' : (lido[2] ?? '');
        blocos.push({
          tipo: 'lances',
          numero: Number(lido[1]),
          brancas,
          pretas: texto[1] ?? '',
          pagina,
        });
      }
    } else {
      for (const [, n] of dentro.matchAll(/src="images\/Fig(\d+)\.jpg"/g))
        blocos.push({ tipo: 'diagrama', numero: Number(n), pagina });
      const texto = limpar(sem);
      if (texto)
        blocos.push({
          tipo: marca !== 'p' || /cenhead/.test(atributos) ? 'titulo' : 'p',
          texto,
          pagina,
        });
    }
    pagina = paginas.at(-1) ?? pagina;
  }
  return blocos;
}
