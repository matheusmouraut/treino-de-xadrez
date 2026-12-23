/** Junta a tradução ao livro montado e confere se ela diz os mesmos lances e as mesmas casas. */
import { makeUci } from 'chessops';
import type { Chess } from 'chessops/chess';
import { parseSan } from 'chessops/san';
import { Partida, posicaoDeFen } from '../../packages/core/src/index.ts';
import type { BlocoDoLivro, Ramo } from '../../packages/content/src/livros.ts';
import { type Arvore, type Bloco, PASSA, soLances } from './montar.ts';

const MARCA = /\[\[(\d+|~)\|([^\]]*)\]\]/g;
/**
 * `§` repete o lance do original e `§{Nf3}` corrige. `§{=Nf3}` só mostra, `§{>Nf3}` segue o lance
 * citado antes, com `<` para voltar um lance e `--` para passar a vez, `§{^Nf3}`, a linha principal, e `§{e5 d5 | Nf3}` joga outros lances antes, sem mostrar.
 */
const SINAL = /§(?:\{([=>^]?)(?:([^}|]+) \| )?([^}]+)\})?/g;

const COLUNAS: Record<string, string> = {
  QR: 'a',
  QKt: 'b',
  QB: 'c',
  Q: 'd',
  K: 'e',
  KB: 'f',
  KKt: 'g',
  KR: 'h',
  R: 'ah',
  Kt: 'bg',
  B: 'cf',
};
/** As casas que `K B 3` pode ser, contadas dos dois lados. */
function casasDoOriginal(texto: string): Set<string> {
  const casas = new Set<string>();
  for (const [, coluna = '', fileira = ''] of texto.matchAll(
    /\b((?:[KQ] )?(?:R|Kt|B)|K|Q) ([1-8])\b/g,
  ))
    for (const c of COLUNAS[coluna.replace(' ', '')] ?? '')
      for (const f of [Number(fileira), 9 - Number(fileira)]) casas.add(`${c}${f}`);
  return casas;
}

export function traduzirLivro(
  arvores: Arvore[],
  blocos: Bloco[],
  linhas: string[],
  /** Onde a análise moderna discorda do livro, pelo número do parágrafo. */
  notas: Map<number, string>,
  avisar: (texto: string) => void,
): { arvores: Ramo[]; blocos: BlocoDoLivro[] } {
  const traducao = new Map(
    linhas.map((l) => {
      const m = /^#(\d+) (.+)$/.exec(l);
      if (!m) throw new Error(`Linha de tradução fora do formato: ${l.slice(0, 60)}`);
      return [Number(m[1]), m[2] as string];
    }),
  );
  if (traducao.size !== linhas.length) throw new Error('Há parágrafo traduzido duas vezes.');

  const posicoes = arvores.map(({ fen, nos }) => {
    const lista: Chess[] = [posicaoDeFen(fen)];
    for (const no of nos) {
      const de = lista[no.pai + 1] as Chess;
      if (no.uci === PASSA) lista.push(passar(de));
      else lista.push(Partida.daPosicao(de).jogar(no.uci).posicao);
    }
    return lista;
  });
  function passar(de: Chess): Chess {
    const outra = de.clone();
    outra.turn = de.turn === 'white' ? 'black' : 'white';
    outra.epSquare = undefined;
    return outra;
  }
  const por = (a: number, pai: number, uci: string): number => {
    const { nos } = arvores[a] as Arvore;
    const igual = nos.findIndex((n) => n.pai === pai && n.uci === uci);
    if (igual >= 0) return igual;
    const lista = posicoes[a] as Chess[];
    const de = lista[pai + 1] as Chess;
    const partida = uci === PASSA ? null : Partida.daPosicao(de).jogar(uci);
    nos.push({ pai, uci, san: partida?.lances[0]?.san ?? PASSA, meio: 0 });
    lista.push(partida?.posicao ?? passar(de));
    return nos.length - 1;
  };
  /** O roque sai como o rei na casa final, igual ao resto do app. */
  const uciDe = (de: Chess, uci: string) => Partida.daPosicao(de).jogar(uci).lances[0]?.uci ?? uci;
  /** Procura, dos pais mais prováveis para os menos, onde o lance corrigido é legal. */
  const ligar = (a: number, sans: string[], pais: number[]): number | null => {
    const [san = '', ...resto] = sans;
    if (san === '<' || san === PASSA) {
      const [de = -1] = pais;
      const no = san === '<' ? (arvores[a]?.nos[de]?.pai ?? -1) : por(a, de, PASSA);
      return ligar(a, resto, [no]);
    }
    const lista = posicoes[a] as Chess[];
    const limpo = san.replace(/[+#]$/, '');
    for (const passa of [false, true])
      for (const pai of new Set(pais)) {
        const no = lista[pai + 1] as Chess;
        if (passa && no.isCheck()) continue;
        const lance = parseSan(passa ? passar(no) : no, limpo);
        if (!lance) continue;
        const feito = por(
          a,
          passa ? por(a, pai, PASSA) : pai,
          uciDe(passa ? passar(no) : no, makeUci(lance)),
        );
        const fim = resto.length ? ligar(a, resto, [feito]) : feito;
        if (fim !== null) return fim;
      }
    return null;
  };

  let n = -1;
  /** O último lance citado no parágrafo anterior. */
  let ultimo = { a: -1, no: -1 };
  const saida = blocos.map((b): BlocoDoLivro => {
    if (b.t === 'diagrama') return b;
    if (b.t === 'lances') {
      const { texto, ...resto } = b;
      const pt = texto
        .replace(/\[\[(\d+|~)\|[^\]]*\]\]/g, '[[$1]]')
        .replace(/Resigns\.?/, 'abandonam')
        .replace(/(Black|White) moves/, 'qualquer lance')
        .replace(/White mates/, 'mate');
      if (/[A-Z][a-z]{2}|~/.test(pt)) avisar(`p.${b.pagina} linha sem tradução: ${pt}`);
      return { ...resto, pt, en: texto };
    }
    n++;
    const pt = traducao.get(n);
    if (!pt) throw new Error(`Falta traduzir o parágrafo ${n}: ${b.texto.slice(0, 80)}`);
    const marcas = [...b.texto.matchAll(MARCA)];
    const sinais = [...pt.matchAll(SINAL)];
    if (marcas.length !== sinais.length)
      throw new Error(`#${n}: ${marcas.length} lances no original e ${sinais.length} na tradução.`);
    const certos: (number | null)[] = [];
    const { arvore: a = -1 } = b;
    const principal = (b.t === 'p' && b.principal) || (b.t === 'p' && b.principal === 0 ? 0 : -1);
    const nos = () => (arvores[a] as Arvore).nos;
    /** Nó do original e o que ficou no lugar dele neste parágrafo. */
    const trocas = new Map<number, number>();
    let i = 0;
    const trocarSinal = (_: string, modo: string, antesDele?: string, san?: string) => {
      const antes = marcas[i]?.[1];
      i++;
      const ligado = antes === undefined || antes === '~' ? null : Number(antes);
      if (san === undefined) {
        // O lance vinha depois de um que foi corrigido: segue pelo caminho novo.
        const no = nos()[ligado ?? -1];
        const outroPai = no && trocas.get(no.pai);
        if (no && ligado !== null && outroPai !== undefined && no.uci !== PASSA) {
          const de = (posicoes[a] as Chess[])[outroPai + 1] as Chess;
          const cabe = parseSan(de, no.san.replace(/[+#]$/, ''));
          if (cabe) {
            const novo = por(a, outroPai, uciDe(de, makeUci(cabe)));
            trocas.set(ligado, novo);
            certos.push(novo);
            return `[[${novo}]]`;
          }
          avisar(`#${n} lance depois de corrigido não cabe: ${no.san}`);
        }
        if (ligado === null)
          avisar(`#${n} lance sem posição: ${marcas[i - 1]?.[2]} em ${pt.slice(0, 60)}`);
        certos.push(ligado);
        return `[[${ligado ?? `~|${marcas[i - 1]?.[2]}`}]]`;
      }
      if (modo === '=') {
        certos.push(null);
        return `[[~|${san}]]`;
      }
      const anterior = certos.findLast((c) => c !== null);
      const daLinha = [principal, nos()[principal]?.pai ?? -1];
      const pais =
        modo === '^'
          ? daLinha
          : [
              ...(ligado === null || modo ? [] : [nos()[ligado]?.pai ?? -1]),
              ...(anterior === undefined || anterior === null
                ? []
                : [anterior, nos()[anterior]?.pai ?? -1]),
              ...daLinha,
              ...(ultimo.a === a ? [ultimo.no, nos()[ultimo.no]?.pai ?? -1] : []),
            ];
      const no = a < 0 ? null : ligar(a, [...(antesDele?.split(' ') ?? []), san], pais);
      if (no === null) avisar(`#${n} lance corrigido não cabe: ${san}`);
      certos.push(no);
      if (ligado !== null && no !== null && no !== ligado) trocas.set(ligado, no);
      return no === null ? `[[~|${san}]]` : `[[${no}]]`;
    };
    const texto = pt.replace(SINAL, trocarSinal);
    const final = certos.findLast((c) => c !== null);
    if (final !== undefined && final !== null) ultimo = { a, no: final };
    const possiveis = casasDoOriginal(b.texto.replace(MARCA, ' '));
    for (const [casa] of pt.replace(SINAL, ' ').matchAll(/[a-h][1-8]\b/g))
      if (!possiveis.has(casa)) avisar(`#${n} casa ${casa} não está no original`);
    if (/\u2014/.test(pt)) avisar(`#${n} tem travessão`);
    i = 0;
    const en = b.texto.replace(MARCA, (_, _no, original: string) => {
      const no = certos[i++] ?? null;
      return `[[${no ?? '~'}|${original}]]`;
    });
    const nota = notas.get(n)?.replace(SINAL, trocarSinal);
    const t = soLances(texto)
      ? 'lances'
      : /^\(|^Brancas:|^\*|^\[1\]/.test(pt)
        ? 'p'
        : /^\d+\. \p{Lu}{2}/u.test(pt)
          ? 'titulo'
          : b.t;
    return {
      t,
      pagina: b.pagina,
      pt: texto,
      en,
      ...(a >= 0 && { arvore: a }),
      ...(nota && { nota }),
    };
  });
  if (n + 1 !== traducao.size)
    throw new Error(`Sobraram ${traducao.size - n - 1} parágrafos traduzidos.`);
  return podar(arvores, saida);
}

/** Tira os lances que nenhum texto nem diagrama usa mais. */
function podar(arvores: Arvore[], blocos: BlocoDoLivro[]) {
  const novos = arvores.map(({ nos }, a) => {
    const usados = new Set<number>();
    const usar = (no: number) => {
      for (let n = no; n >= 0 && !usados.has(n); n = nos[n]?.pai ?? -1) usados.add(n);
    };
    for (const b of blocos) {
      if (b.arvore !== a) continue;
      if (b.t === 'diagrama') usar(b.no ?? -1);
      else for (const [, no] of `${b.pt} ${b.nota ?? ''}`.matchAll(/\[\[(\d+)/g)) usar(Number(no));
    }
    // Um lance corrigido entra no fim: o pai pode ter número maior. A ordem nova põe o pai antes.
    const fila = [...usados].sort((x, y) => x - y);
    const novo = new Map<number, number>([[-1, -1]]);
    while (fila.length) {
      const i = fila.findIndex((n) => novo.has(nos[n]?.pai ?? -1));
      const [no = 0] = fila.splice(i, 1);
      novo.set(no, novo.size - 1);
    }
    return novo;
  });
  const trocar = (texto: string, a: number) =>
    texto.replace(/\[\[(\d+)/g, (_, no: string) => `[[${novos[a]?.get(Number(no))}`);
  return {
    arvores: arvores.map(({ fen, nos }, a): Ramo => {
      const lista: Ramo['nos'] = [];
      for (const [de, para] of novos[a] ?? []) {
        const no = nos[de];
        if (no) lista[para] = [novos[a]?.get(no.pai) ?? -1, no.uci, no.san];
      }
      return { fen, nos: lista };
    }),
    blocos: blocos.map((b): BlocoDoLivro => {
      const a = b.arvore ?? -1;
      if (b.t === 'diagrama')
        return b.no === undefined ? b : { ...b, no: novos[a]?.get(b.no) ?? -1 };
      return {
        ...b,
        pt: trocar(b.pt, a),
        en: trocar(b.en, a),
        ...(b.nota && { nota: trocar(b.nota, a) }),
      };
    }),
  };
}
