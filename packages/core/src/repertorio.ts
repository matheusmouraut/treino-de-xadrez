import { linhaEmPortugues } from './comentario.ts';
import { type Cor, Partida } from './partida.ts';

/** Uma abertura do repertório: as linhas, em UCI, vistas do lado de `cor`. */
export type LinhasDeAbertura = {
  id: string;
  cor: Cor;
  linhas: readonly { id: string; lances: readonly string[] }[];
};

type No = {
  /** Lances que as linhas jogam aqui. */
  lances: Set<string>;
  /** Linhas que passam por aqui. */
  linhas: Set<string>;
};
/** As posições das linhas. A mesma posição por outro caminho é o mesmo nó. */
export type Arvore = { cor: Cor; nos: Map<string, No> };

const chave = (fen: string) => fen.split(' ').slice(0, 4).join(' ');

export function montarArvore(cor: Cor, aberturas: readonly LinhasDeAbertura[]): Arvore {
  const nos = new Map<string, No>();
  for (const abertura of aberturas) {
    if (abertura.cor !== cor) continue;
    for (const linha of abertura.linhas) {
      const partida = Partida.deLances(linha.lances);
      partida.posicoes.forEach((_, i) => {
        const c = chave(partida.fenEm(i));
        const no = nos.get(c) ?? { lances: new Set(), linhas: new Set() };
        const lance = partida.lances[i]?.uci;
        if (lance) no.lances.add(lance);
        no.linhas.add(linha.id);
        nos.set(c, no);
      });
    }
  }
  return { cor, nos };
}

const ehMinha = (c: string, cor: Cor) => c.split(' ')[1] === (cor === 'white' ? 'w' : 'b');

/** As duas pedem lances diferentes na mesma posição de quem estuda. */
export function conflitam(a: LinhasDeAbertura, b: LinhasDeAbertura): boolean {
  if (a.cor !== b.cor || a.id === b.id) return false;
  const juntas = montarArvore(a.cor, [a, b]);
  const [deA, deB] = [montarArvore(a.cor, [a]), montarArvore(a.cor, [b])];
  return [...juntas.nos].some(([c, no]) => {
    if (!ehMinha(c, a.cor) || no.lances.size < 2) return false;
    const [x, y] = [deA.nos.get(c)?.lances, deB.nos.get(c)?.lances];
    return !!x?.size && !!y?.size && ![...x].some((l) => y.has(l));
  });
}

export type Lacuna = {
  /** Do começo até o lance do rival que ficou sem resposta. */
  lances: string[];
  /** Aberturas que respondem. */
  aberturas: string[];
};

/** Respostas do rival que as outras aberturas do app ensinam e as escolhidas não cobrem. */
export function lacunas(
  cor: Cor,
  escolhidas: readonly LinhasDeAbertura[],
  todas: readonly LinhasDeAbertura[],
): Lacuna[] {
  const arvore = montarArvore(cor, escolhidas);
  const achadas = new Map<string, Lacuna>();
  for (const abertura of todas) {
    if (abertura.cor !== cor || escolhidas.some((e) => e.id === abertura.id)) continue;
    if (escolhidas.some((e) => conflitam(e, abertura))) continue;
    for (const { lances } of abertura.linhas) {
      const saida = compararComArvore(arvore, lances);
      if (saida.tipo !== 'rival') continue;
      const ate = lances.slice(0, saida.lance + 1);
      const c = ate.join(' ');
      const lacuna = achadas.get(c) ?? { lances: ate, aberturas: [] };
      if (!lacuna.aberturas.includes(abertura.id)) lacuna.aberturas.push(abertura.id);
      achadas.set(c, lacuna);
    }
  }
  return [...achadas.values()];
}

export type Saida = {
  /** `eu`: a pessoa jogou outro lance. `rival`: não há resposta preparada. `fim`: seguiu tudo. */
  tipo: 'eu' | 'rival' | 'fim';
  /** Meio-lance em que a partida deixou as linhas, contado do zero. */
  lance: number;
  /** Posição em que isso aconteceu, antes do lance. */
  fen: string;
  esperados: string[];
  /** Linhas que passam pela última posição em comum. */
  linhas: string[];
};

/** Até onde uma partida seguiu as linhas, e quem saiu primeiro. */
export function compararComArvore(arvore: Arvore, lances: readonly string[]): Saida {
  let partida = Partida.nova();
  let ultimo: No | undefined;
  for (let i = 0; ; i++) {
    const { fen } = partida;
    const no = arvore.nos.get(chave(fen));
    const linhas = [...((no ?? ultimo)?.linhas ?? [])];
    const fim: Saida = { tipo: 'fim', lance: i, fen, esperados: [], linhas };
    const lance = lances[i];
    if (!no || !no.lances.size || !lance) return fim;
    const depois = partida.jogar(lance);
    // Outra ordem de lances que cai em posição conhecida continua no repertório.
    if (!arvore.nos.has(chave(depois.fen))) {
      const tipo = partida.vez === arvore.cor ? 'eu' : 'rival';
      return { ...fim, tipo, esperados: [...no.lances] };
    }
    ultimo = no;
    partida = depois;
  }
}

export type PartidaJogada = { id: string; cor: Cor; lances: readonly string[]; quando: number };
export type Ocorrencia = {
  tipo: 'eu' | 'rival';
  /** Do começo até o lance que saiu das linhas. */
  lances: string[];
  fen: string;
  esperados: string[];
  vezes: number;
  /** A partida mais recente em que aconteceu. */
  partidaId: string;
};

/**
 * O que as partidas mostram do repertório: onde a pessoa saiu dele, o que o rival jogou sem
 * resposta preparada e quantas partidas passaram por linha. O primeiro lance da pessoa não conta
 * como saída: jogar outra abertura é escolha.
 */
export function lerPartidas(arvore: Arvore, partidas: readonly PartidaJogada[]) {
  const ocorrencias = new Map<string, Ocorrencia>();
  const porLinha = new Map<string, number>();
  const recentes = [...partidas].sort((a, b) => b.quando - a.quando);
  for (const p of recentes) {
    if (p.cor !== arvore.cor) continue;
    const saida = compararComArvore(arvore, p.lances);
    // Menos de dois lances de cada lado ainda não diz de que linha se trata.
    if (saida.lance >= 3) {
      for (const l of saida.linhas) porLinha.set(l, (porLinha.get(l) ?? 0) + 1);
    }
    if (saida.tipo === 'fim' || (saida.tipo === 'eu' && saida.lance < 2)) continue;
    const c = `${chave(saida.fen)} ${p.lances[saida.lance]}`;
    const antes = ocorrencias.get(c);
    if (antes) antes.vezes++;
    else {
      ocorrencias.set(c, {
        tipo: saida.tipo,
        lances: p.lances.slice(0, saida.lance + 1),
        fen: saida.fen,
        esperados: saida.esperados,
        vezes: 1,
        partidaId: p.id,
      });
    }
  }
  const lista = [...ocorrencias.values()].sort((a, b) => b.vezes - a.vezes);
  return { ocorrencias: lista, porLinha };
}

/** "1.e4 c5 2.Cf3", em português. */
export const numerada = (lances: readonly string[]): string =>
  linhaEmPortugues(Partida.nova().posicao, lances)
    .map((san, i) => (i % 2 ? san : `${i / 2 + 1}.${san}`))
    .join(' ');
