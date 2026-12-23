/** Liga cada lance escrito no livro a uma posição de verdade. */
import { makeFen } from 'chessops/fen';
import { Chess } from 'chessops/chess';
import {
  FEN_INICIAL,
  LANCE_DESCRITIVO,
  type LanceDescritivo,
  lerDescritivo,
  lerLinhaDescritiva,
  Partida,
  posicaoDeFen,
} from '../../packages/core/src/index.ts';
import type { Bruto } from './ler-html.ts';

export type No = { pai: number; uci: string; san: string; meio: number };
export type Arvore = { fen: string; nos: No[] };
/** No texto, `[[k|original]]` é o lance `k` da árvore e `[[~|original]]`, um lance sem posição. */
export type Bloco =
  | { t: 'titulo' | 'p'; pagina: number; texto: string; arvore?: number; principal?: number }
  | { t: 'diagrama'; pagina: number; numero: number; fen: string; arvore?: number; no?: number }
  | { t: 'lances'; pagina: number; texto: string; arvore?: number };

type Achado = {
  lance: LanceDescritivo | string;
  original: string;
  meio?: number;
  de: number;
  ate: number;
};
export const PASSA = '--';
const meioDe = (numero: number, pretas: boolean) => numero * 2 + (pretas ? 1 : 0);

export const arrumar = (texto: string) =>
  texto
    .replace(/ X /g, ' x ')
    .replace(/(\d) ?\.\.\. ?/g, '$1...')
    .replace(/(?<!\.)\.\.\.(?=[ \w])/g, '...');

/** `leituras` diz, por página e trecho, o lance certo quando a notação não basta. */
export type Ajustes = {
  /** Erros de impressão ou de transcrição: [página, como está, como deve ser]. */
  textos: [number, string, string][];
  /** [página, lance como está no livro, UCI, qual ocorrência na página se não forem todas]. */
  leituras: [number, string, string, number?][];
  /** Exemplos que continuam a posição do anterior. */
  seguem: number[];
  /** Diagramas em que a numeração recomeça: [número, meio-lance em que a árvore nova começa]. */
  novas: [number, number][];
};

function acharLances(texto: string): Achado[] {
  const achados: Achado[] = [];
  for (const m of texto.matchAll(LANCE_DESCRITIVO)) {
    const original = m[0].trimEnd();
    const lance = lerDescritivo(original);
    if (!lance) continue;
    // O `7` de `R - B 7` não é o número do lance seguinte.
    const antes = texto.slice(achados.at(-1)?.ate ?? 0, m.index);
    const numero = /(?:^|[^\d-])(\d{1,2})(\. ?\.{2,}|\.{2,}|\.)? ?$/.exec(antes);
    const dito = /\bmove (\d+),? (?:if )?(Black|White)[^.;-]{0,30}$/.exec(antes);
    achados.push({
      lance,
      original,
      de: m.index,
      ate: m.index + original.length,
      ...(!numero && dito && { meio: meioDe(Number(dito[1]), dito[2] === 'Black') }),
      ...(numero && { meio: meioDe(Number(numero[1]), (numero[2]?.length ?? 0) > 1) }),
    });
  }
  return achados;
}

/** Sobra só número e pontuação quando se tiram os lances. */
export const soLances = (marcado: string) =>
  /\[\[/.test(marcado) && !/\p{L}/u.test(marcado.replace(/\[\[[^\]]*\]\]/g, ''));

/** Sem rei no tabuleiro não há regra que valha: o diagrama só ilustra. */
const temReis = (tabuleiro: string) => /K/.test(tabuleiro) && /k/.test(tabuleiro);

function fenDoDiagrama(tabuleiro: string, meio: number): string {
  const fileiras = tabuleiro.split('/').map((f) => f.replace(/\d/g, (d) => '.'.repeat(Number(d))));
  const em = (casa: string) => fileiras[8 - Number(casa[1])]?.['abcdefgh'.indexOf(casa[0] ?? '')];
  const roque =
    (em('e1') === 'K' ? (em('h1') === 'R' ? 'K' : '') + (em('a1') === 'R' ? 'Q' : '') : '') +
    (em('e8') === 'k' ? (em('h8') === 'r' ? 'k' : '') + (em('a8') === 'r' ? 'q' : '') : '');
  return `${tabuleiro} ${meio % 2 ? 'b' : 'w'} ${roque || '-'} - 0 ${Math.floor(meio / 2)}`;
}

export function montarLivro(
  crus: Bruto[],
  diagramas: string[],
  ajustes: Ajustes,
  avisar: (texto: string) => void,
) {
  const corrigir = (texto: string, pagina: number) =>
    ajustes.textos.reduce((t, [p, de, para]) => (p === pagina ? t.replace(de, para) : t), texto);
  const brutos = crus.map((b): Bruto => {
    if (b.tipo === 'diagrama') return b;
    if (b.tipo !== 'lances') return { ...b, texto: corrigir(b.texto, b.pagina) };
    const { brancas, pretas, pagina } = b;
    return { ...b, brancas: corrigir(brancas, pagina), pretas: corrigir(pretas, pagina) };
  });
  const arvores: Arvore[] = [];
  const blocos: Bloco[] = [];
  let posicoes: Chess[] = [];
  let atual = -1;
  let principal = -1;
  const arvore = () => arvores[atual] as Arvore;
  const pos = (no: number) => posicoes[no + 1] as Chess;
  const meioDoNo = (no: number) =>
    no < 0 ? pos(-1).fullmoves * 2 + (pos(-1).turn === 'black' ? 1 : 0) : 0;
  /** Meio-lance que falta jogar depois do nó. */
  const vezDe = (no: number) => (no < 0 ? meioDoNo(-1) : (arvore().nos[no]?.meio ?? 0) + 1);
  const abrir = (fen: string) => {
    arvores.push({ fen, nos: [] });
    atual = arvores.length - 1;
    posicoes = [posicaoDeFen(fen)];
    principal = -1;
  };
  const por = (pai: number, uci: string, meio = vezDe(pai)): number => {
    const { nos } = arvore();
    const igual = nos.findIndex((n) => n.pai === pai && n.uci === uci);
    if (igual >= 0) return igual;
    const antes = pos(pai);
    let san = PASSA;
    let depois = antes.clone();
    if (uci === PASSA) {
      depois.turn = antes.turn === 'white' ? 'black' : 'white';
      depois.epSquare = undefined;
    } else {
      const partida = Partida.daPosicao(antes).jogar(uci);
      san = partida.lances[0]?.san ?? '';
      depois = partida.posicao;
    }
    nos.push({ pai, uci, san, meio: uci === PASSA ? vezDe(pai) : meio });
    posicoes.push(depois);
    return nos.length - 1;
  };
  const vistos = new Map<string, number>();
  /** Troca a leitura de um lance que o arquivo de ajustes resolve. */
  const comLeitura = (achados: Achado[], pagina: number, contar: boolean) => {
    for (const a of achados) {
      const chave = `${pagina} ${a.original}`;
      const vez = (vistos.get(chave) ?? 0) + 1;
      if (contar) vistos.set(chave, vez);
      const leitura = ajustes.leituras.find(
        ([p, o, , n]) => p === pagina && o === a.original && (n === undefined || n === vez),
      );
      if (leitura) a.lance = leitura[2];
    }
    return achados;
  };
  const caminho = (no: number): number[] =>
    no < 0 ? [-1] : [...caminho(arvore().nos[no]?.pai ?? -1), no];

  const jogarRun = (pai: number, run: Achado[]): number[] => {
    const { ucis, outra } = lerLinhaDescritiva(
      pos(pai),
      run.map((a) => a.lance),
    );
    // Avisa só no primeiro lance em dúvida, para não repetir a cada lance da partida.
    if (outra && outra[0] !== ucis[0] && !/moves/.test(run[0]?.original ?? ''))
      avisar(
        `duas leituras: ${run[0]?.original} = ${ucis[0]} ou ${outra[0]} em ${makeFen(pos(pai).toSetup())}`,
      );
    let no = pai;
    let meio = run[0]?.meio;
    return ucis.map((uci) => {
      no = por(no, uci, meio);
      if (meio !== undefined) meio++;
      return no;
    });
  };
  const passar = (de: Chess): Chess | null => {
    if (de.isCheck()) return null;
    const outra = de.clone();
    outra.turn = de.turn === 'white' ? 'black' : 'white';
    outra.epSquare = undefined;
    return outra.isCheck() && outra.toSetup().board.occupied.size() < 3 ? null : outra;
  };
  type Pai = { no: number; passa?: boolean };
  /** O primeiro pai de onde a sequência inteira é legal. Sem nenhum, o que vai mais longe. */
  const melhorPai = (
    run: Achado[],
    candidatos: Iterable<Pai>,
  ): (Pai & { feitos: number }) | null => {
    let melhor: (Pai & { feitos: number }) | null = null;
    for (const c of candidatos) {
      const de = c.passa ? passar(pos(c.no)) : pos(c.no);
      if (!de) continue;
      const { ucis } = lerLinhaDescritiva(
        de,
        run.map((a) => a.lance),
      );
      if (ucis.length > (melhor?.feitos ?? 0)) melhor = { ...c, feitos: ucis.length };
      if (ucis.length === run.length) break;
    }
    return melhor;
  };
  /** A numeração do livro manda. Quando ela recomeça, vale a posição em que os lances cabem. */
  const acharPai = (run: Achado[], ordem: number[]): number | null => {
    const meio = run[0]?.meio ?? 0;
    const unicos = [...new Set(ordem)];
    const vez = meio % 2 ? 'black' : 'white';
    const certo = melhorPai(
      run,
      unicos.filter((n) => vezDe(n) === meio && pos(n).turn === vez).map((no) => ({ no })),
    );
    if (certo?.feitos === run.length) return certo.no;
    const outro = melhorPai(run, [
      ...unicos.filter((n) => pos(n).turn === vez).map((no) => ({ no })),
      ...unicos.filter((n) => pos(n).turn !== vez).map((no) => ({ no, passa: true })),
    ]);
    if (!outro || outro.feitos <= (certo?.feitos ?? 0) || (outro.feitos < 2 && run.length > 1))
      return certo?.no ?? null;
    return outro.passa ? por(outro.no, PASSA) : outro.no;
  };

  const proximosDaPrincipal = (desde: number): Achado[] => {
    const lista: Achado[] = [];
    for (let i = desde; i < brutos.length && lista.length < 40; i++) {
      const b = brutos[i];
      if (!b || (b.tipo === 'p' && /^\*?Example/.test(b.texto)) || b.tipo === 'titulo') break;
      if (b.tipo !== 'lances') continue;
      for (const [texto, pretas] of [
        [b.brancas, false],
        [b.pretas, true],
      ] as const) {
        const achado = comLeitura(acharLances(arrumar(texto)), b.pagina, false)[0];
        if (!achado) continue;
        const meio = meioDe(b.numero, pretas);
        const ultimo = lista.at(-1)?.meio;
        if (ultimo !== undefined && meio !== ultimo + 1) return lista;
        lista.push({ ...achado, meio });
      }
    }
    return lista;
  };

  /** O primeiro lance numerado depois do diagrama diz de quem é a vez. */
  const vezDepoisDe = (desde: number): number => {
    for (const b of brutos.slice(desde, desde + 8)) {
      if (b.tipo === 'diagrama') break;
      if (b.tipo === 'lances') return meioDe(b.numero, !b.brancas);
      const achado = acharLances(arrumar(b.texto)).find((a) => a.meio !== undefined);
      if (achado?.meio) return achado.meio;
      if (b !== brutos[desde] && /^\*?Example/.test(b.texto)) break;
    }
    return 2;
  };

  brutos.forEach((b, i) => {
    if (b.tipo === 'diagrama') {
      const tabuleiro = diagramas[b.numero - 1] as string;
      const igual = (no: number) => makeFen(pos(no).toSetup()).split(' ')[0] === tabuleiro;
      const base = { t: 'diagrama' as const, pagina: b.pagina, numero: b.numero };
      if (!temReis(tabuleiro)) {
        blocos.push({ ...base, fen: `${tabuleiro} w - - 0 1` });
        return;
      }
      const candidatos = atual < 0 ? [] : [principal, ...arvore().nos.keys()].filter(igual);
      const no = candidatos[0];
      const nova = ajustes.novas.find(([n]) => n === b.numero)?.[1];
      if (no !== undefined && nova === undefined) {
        blocos.push({ ...base, fen: makeFen(pos(no).toSetup()), arvore: atual, no });
        return;
      }
      const meio = nova ?? vezDepoisDe(i + 1);
      const anterior = atual >= 0 && principal >= 0 ? makeFen(pos(principal).toSetup()) : '';
      if (!nova && anterior && vezDe(principal) === meio)
        avisar(`diagrama ${b.numero} difere da linha: ${tabuleiro} x ${anterior.split(' ')[0]}`);
      abrir(fenDoDiagrama(tabuleiro, meio));
      blocos.push({ ...base, fen: arvore().fen, arvore: atual, no: -1 });
      return;
    }
    if (b.tipo === 'lances') {
      const run = proximosDaPrincipal(i);
      if (run.length && atual < 0) abrir(FEN_INICIAL);
      const marcas: string[] = [];
      for (const [texto, pretas] of [
        [b.brancas, false],
        [b.pretas, true],
      ] as const) {
        if (!texto) continue;
        const achado = acharLances(arrumar(texto))[0];
        if (!achado) {
          marcas.push(arrumar(texto));
          continue;
        }
        const agora = meioDe(b.numero, pretas);
        comLeitura([achado], b.pagina, true);
        const resto = run.slice(run.findIndex((a) => a.meio === agora));
        const cam = caminho(principal).reverse();
        const segue = cam.find((n) => vezDe(n) === agora);
        const pai =
          segue !== undefined && melhorPai(resto, [{ no: segue }])?.feitos
            ? segue
            : acharPai(resto, [...cam, ...[...arvore().nos.keys()].reverse(), -1]);
        const nos = pai === null ? [] : jogarRun(pai, resto);
        const no = nos[0];
        if (no === undefined) {
          avisar(`p.${b.pagina} linha principal parou: ${b.numero} ${pretas ? '...' : ''}${texto}`);
          marcas.push(`[[~|${arrumar(texto)}]]`);
        } else {
          principal = no;
          marcas.push(`[[${no}|${arrumar(texto)}]]`);
        }
      }
      blocos.push({
        t: 'lances',
        pagina: b.pagina,
        texto: `${b.numero}${b.brancas ? '.' : '...'} ${marcas.join(' ')}`,
        ...(atual >= 0 && { arvore: atual }),
      });
      return;
    }
    const texto = arrumar(b.texto);
    if (b.tipo === 'titulo' && !/^\d+\.+ ?[KQRBP]/.test(texto)) {
      blocos.push({ t: 'titulo', pagina: b.pagina, texto });
      if (/^GAME/.test(texto)) abrir(FEN_INICIAL);
      return;
    }
    const exemplo = /^\*?Example (\d+)/.exec(texto);
    if (exemplo) {
      // O diagrama às vezes vem logo antes do título do exemplo.
      const diagrama = blocos.slice(-2).find((x) => x.t === 'diagrama');
      // A numeração recomeça: o exemplo ganha a própria árvore.
      if (diagrama?.t === 'diagrama' && diagrama.no !== undefined && diagrama.no >= 0) {
        const tabuleiro = diagrama.fen.split(' ')[0] as string;
        abrir(fenDoDiagrama(tabuleiro, vezDepoisDe(i)));
        Object.assign(diagrama, { fen: arvore().fen, arvore: atual, no: -1 });
      }
      const antes = ajustes.seguem.includes(Number(exemplo[1])) || diagrama?.t === 'diagrama';
      if (!antes) {
        atual = -1;
        principal = -1;
      }
      // Exemplo sem diagrama logo depois começa da posição inicial.
      const segue = brutos.slice(i + 1).find((x) => x.tipo !== 'p');
      if (!antes && segue?.tipo === 'lances') abrir(FEN_INICIAL);
    }
    const achados = comLeitura(acharLances(texto), b.pagina, true);
    const achou = new Map<Achado, number>();
    const fundo = (ate: number) =>
      [...texto.slice(0, ate)].reduce(
        (n, c) => (c === '(' ? n + 1 : c === ')' ? Math.max(0, n - 1) : n),
        0,
      );
    const nivel = new Map(achados.map((a) => [a, fundo(a.de)]));
    /** O texto entre dois lances, sem o que está entre parênteses. */
    const entre = (a: Achado, c: Achado) => {
      let t = texto.slice(a.ate, c.de);
      while (/\([^()]*\)/.test(t)) t = t.replace(/\([^()]*\)/g, ' ');
      return t.replace(/\d+\.* ?$/, '');
    };
    const ler = (grupo: Achado[], base: number | null) => {
      let cursor = base ?? principal;
      let numerado = base !== null;
      let mencao: number | null = null;
      for (let k = 0; k < grupo.length;) {
        const primeiro = grupo[k] as Achado;
        const run = [primeiro];
        for (let j = k + 1; j < grupo.length; j++) {
          const este = grupo[j] as Achado;
          const meio = primeiro.meio === undefined ? undefined : primeiro.meio + run.length;
          const meioTexto = entre(grupo[j - 1] as Achado, este);
          const cola = /^[\s!?.,;*]*(?:(?:best|then|in reply|etc)\b[\s.,;]*)?$/.test(meioTexto);
          if (este.meio === undefined ? !cola : meio === undefined ? !cola : este.meio !== meio)
            break;
          if (!cola && /\(|\)|\b(or|if)\b/i.test(meioTexto)) break;
          run.push(este);
        }
        k += run.length;
        if (atual < 0) continue;
        const todos = [...arvore().nos.keys()].reverse();
        const linha = [...caminho(cursor).reverse(), ...caminho(principal).reverse(), ...todos, -1];
        const frase = texto.slice(Math.max(0, primeiro.de - 60), primeiro.de);
        let inicio: number | null;
        if (primeiro.meio !== undefined) inicio = acharPai(run, linha);
        else {
          const de = numerado ? cursor : principal;
          const antes: Pai = { no: arvore().nos[de]?.pai ?? -1 };
          const agora = [...new Set([de, principal])].map((no): Pai => ({ no }));
          const passa = agora.map(({ no }): Pai => ({ no, passa: true }));
          const segue: Pai[] = mencao === null ? [] : [{ no: mencao, passa: true }, { no: mencao }];
          const ameaca = /threat|prevent|stop|intend|idea|object|avoid|want/i.test(frase);
          const troca =
            /\b(if|had|instead|better|best|prefer|alternative|should|would|could|not)\b/i;
          const depois = /(follow|then|finally|because of|account of|reply)[^.;]{0,25}$/i.test(
            frase,
          );
          // "White threatened": a ameaça era antes do lance que acabou de responder a ela.
          const ameacou = /threatened\b[^.;]*$/i.test(frase) && !/^now/i.test(frase);
          const ordem = ameacou
            ? [{ ...antes, passa: true }, ...passa, ...agora, antes]
            : ameaca
              ? [...passa, ...agora, antes]
              : troca.test(frase) && (!numerado || base !== null)
                ? [antes, ...agora, ...passa]
                : [...agora, ...passa, antes];
          const tudo = depois ? [...segue, ...ordem] : [...ordem, ...segue];
          // "White threatens", "should Black play": a frase diz de quem é o lance.
          const quem = /\b(White|Black)\b(?!'s)[^.;]*$/.exec(
            texto.slice(Math.max(0, primeiro.de - 90), primeiro.de).replace(/^.*[.;] /, ''),
          )?.[1];
          const vez = (c: Pai) => (pos(c.no).turn === 'white') !== !!c.passa;
          const certos = quem ? tudo.filter((c) => vez(c) === (quem === 'White')) : tudo;
          const melhor = melhorPai(run, [...certos, ...tudo.filter((c) => !certos.includes(c))]);
          inicio = melhor && (melhor.passa ? por(melhor.no, PASSA) : melhor.no);
        }
        const nos = inicio === null ? [] : jogarRun(inicio, run);
        run.forEach((a, n) => {
          const no = nos[n];
          if (no !== undefined) achou.set(a, no);
        });
        if (nos.length < run.length && (primeiro.meio !== undefined || run.length > 1))
          avisar(
            `p.${b.pagina} [${atual}] parou em ${nos.length} de ${run.length}: ${run.map((a) => a.original).join(', ')}`,
          );
        const ultimo = nos.at(-1);
        if (ultimo !== undefined && primeiro.meio !== undefined) {
          cursor = ultimo;
          numerado = true;
        } else if (ultimo !== undefined) mencao = ultimo;
      }
    };
    ler(
      achados.filter((a) => nivel.get(a) === 0),
      null,
    );
    // Entre parênteses, a variante parte do lance que veio antes deles.
    const dentro: Achado[][] = [];
    achados.forEach((a, n) => {
      if (!nivel.get(a)) return;
      const anterior = achados[n - 1];
      const junto =
        anterior && nivel.get(anterior) && !texto.slice(anterior.ate, a.de).includes(')');
      if (junto) dentro.at(-1)?.push(a);
      else dentro.push([a]);
    });
    for (const grupo of dentro) {
      const n = achados.indexOf(grupo[0] as Achado);
      const anterior = achados.slice(0, n).findLast((a) => !nivel.get(a) && achou.has(a));
      ler(grupo, anterior ? (achou.get(anterior) ?? null) : null);
    }
    // `1. ........ R - B 3`, sozinho no parágrafo, é lance da linha principal.
    const so =
      achados.length === 1 && /\.{6,} \S.{0,20}$/.test(texto) && achou.get(achados[0] as Achado);
    if (so !== undefined && so !== false) principal = so;
    let saida = '';
    let lido = 0;
    for (const a of achados) {
      saida += `${texto.slice(lido, a.de)}[[${achou.get(a) ?? '~'}|${a.original}]]`;
      lido = a.ate;
    }
    saida += texto.slice(lido);
    // Parágrafo só de lances, como `1. P - B 5, K - K 2.`, também é linha principal.
    const fim = achou.get(achados.at(-1) as Achado);
    if (soLances(saida) && fim !== undefined) principal = fim;
    blocos.push({
      t: 'p',
      pagina: b.pagina,
      texto: saida,
      ...(atual >= 0 && { arvore: atual, principal }),
    });
  });
  return { arvores, blocos };
}
