import type {
  BlocoDoLivro,
  FichaDoLivro,
  SecaoDoLivro,
} from '../../packages/content/src/livros.ts';

const CAMPOS = {
  id: 'string',
  titulo: 'string',
  original: 'string',
  autor: 'string',
  morte: 'number',
  tradutor: 'string',
  edicao: 'string',
  ano: 'number',
  origem: 'string',
  arquivo: 'string',
  baixado: 'string',
  brasil: 'string',
  eua: 'string',
  nivel: 'string',
  traducao: 'string',
} as const;

/** Livro sem direitos claros não entra: falta de campo é erro, não aviso. */
export function conferirFicha(entrada: Record<string, unknown>, ano: number) {
  const faltam = Object.entries(CAMPOS).filter(([campo, tipo]) => {
    const valor = entrada[campo];
    return typeof valor !== tipo || valor === '' || valor === 0;
  });
  if (faltam.length)
    throw new Error(
      `${entrada['id'] ?? 'Livro'} recusado. Falta: ${faltam.map(([c]) => c).join(', ')}.`,
    );
  const ficha = entrada as FichaDoLivro & { arquivo: string };
  if (ano - ficha.morte <= 70)
    throw new Error(`${ficha.id} recusado: protegido no Brasil até o fim de ${ficha.morte + 70}.`);
  return ficha;
}

const NOMES = /\b(ruy lopez|petroff|francesa|gambito da dama)\b/g;
const arrumarTitulo = (texto: string) =>
  texto
    .toLowerCase()
    .replace(NOMES, (n) => n.replace(/\b(?!da\b)\p{L}/gu, (c) => c.toUpperCase()))
    .replace(/^(\d+\. |partida \d+\. )?(["\p{L}]+)/u, (_, n: string | undefined, p: string) => {
      const inicio = p.replace(/\p{L}/u, (c) => c.toUpperCase());
      return (n ? n.replace(/^p/, 'P') : '') + inicio;
    });

/** Cada seção numerada, cada partida e as notas. A abertura do capítulo fica com a primeira seção. */
export function montarSecoes(blocos: BlocoDoLivro[]): SecaoDoLivro[] {
  const secoes: SecaoDoLivro[] = [];
  let capitulo = '';
  let abertura: number | null = null;
  blocos.forEach((b, i) => {
    if (b.t !== 'titulo') return;
    const cap = /^(CAPÍTULO|PARTE) [IVX]+$/.exec(b.pt);
    if (cap) {
      abertura ??= i;
      const seguinte = blocos[i + 1];
      if (cap[1] === 'CAPÍTULO' && seguinte?.t === 'titulo') capitulo = seguinte.pt;
      else if (b.pt === 'PARTE II') capitulo = 'Partidas comentadas';
      b.pt = b.pt.replace(/^(.)(\p{L}+)/u, (_, a: string, r: string) => a + r.toLowerCase());
      return;
    }
    const numerada = /^(\d+)\. /.exec(b.pt);
    const partida = /^PARTIDA (\d+)\. /.exec(b.pt);
    if (!numerada && !partida && b.pt !== 'Notas') return;
    b.pt = arrumarTitulo(b.pt);
    const [evento, jogadores] = [blocos[i + 1], blocos[i + 2]].map((x) =>
      x && 'pt' in x ? x.pt : '',
    );
    const nomes = /Brancas: (.+?)\. Pretas: (.+?)\.?$/.exec(jogadores ?? '');
    secoes.push({
      id: numerada?.[1] ?? (partida ? `p${partida[1]}` : 'notas'),
      titulo: b.pt,
      ...(partida &&
        nomes && { detalhe: `${nomes[1]} x ${nomes[2]}, ${evento?.replace(/[()]/g, '')}` }),
      capitulo: b.pt === 'Notas' ? 'Notas' : capitulo,
      de: abertura ?? i,
      ate: blocos.length,
    });
    const anterior = secoes.at(-2);
    if (anterior) anterior.ate = abertura ?? i;
    abertura = null;
  });
  return secoes;
}
