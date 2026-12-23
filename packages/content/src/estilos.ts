import {
  type Acaso,
  comparar,
  type Cor,
  type Diferencas,
  type Medidas,
  type Perfil,
  resumir,
  TRACOS,
  type Traco,
} from '@xadrez/core';
import { semMarcas } from './biblioteca.ts';
import type { Livro } from './livros.ts';
import { PARTIDAS } from './partidas.ts';

/** Continuação em UCI e em quantas partidas ela apareceu. */
export type LinhaJogada = [lances: string, vezes: number];
export type EstiloMedido = {
  partidas: number;
  /** Quantas de cada lado. */
  cores: { brancas: number; pretas: number };
  perfil: Perfil;
  /** Aberturas mais jogadas, com o número de partidas. */
  nomes: { brancas: [nome: string, vezes: number][]; pretas: [nome: string, vezes: number][] };
  aberturas: { brancas: LinhaJogada[]; pretas: LinhaJogada[] };
};
export type Estilos = {
  base: Perfil;
  mestres: Record<string, EstiloMedido>;
  /** Jogadores do Lichess por faixa, a partir de `de`. */
  amadores: { de: number; perfil: Perfil }[];
};

type Curto = Record<string, number[]>;
const abrirPerfil = (curto: Curto): Perfil =>
  Object.fromEntries(
    TRACOS.map((t) => {
      const [media = 0, desvio = 0, n = 0] = curto[t] ?? [];
      return [t, { media, desvio, n }];
    }),
  ) as Perfil;

let abertos: Promise<Estilos> | undefined;
/** Médias e contagens medidas por `data/mestres.ts`. Só carrega quando alguém pede. */
export function abrirEstilos(): Promise<Estilos> {
  abertos ??= import('./estilos.json', { with: { type: 'json' } }).then(({ default: lido }) => ({
    base: abrirPerfil(lido.base),
    mestres: Object.fromEntries(
      Object.entries(lido.mestres).map(([id, m]) => [
        id,
        {
          partidas: m.partidas,
          cores: m.cores,
          perfil: abrirPerfil(m.perfil),
          nomes: m.nomes as unknown as EstiloMedido['nomes'],
          aberturas: m.aberturas as unknown as EstiloMedido['aberturas'],
        },
      ]),
    ),
    amadores: lido.amadores.map((a) => ({ de: a.de, perfil: abrirPerfil(a.perfil) })),
  }));
  abertos.catch(() => (abertos = undefined));
  return abertos;
}

/**
 * Mestres cujas partidas separadas ficaram mais perto do próprio perfil do que de qualquer outro.
 * Ver `docs/mestres.md`. Os demais mostram as medidas, mas não entram em "Encontre seu estilo".
 */
export const NAO_SE_DISTINGUEM: ReadonlySet<string> = new Set(['petrosian', 'spassky', 'lasker']);

/** Sorteia o próximo lance do mestre pela frequência real. Nulo quando a partida saiu do livro. */
export function lanceDoMestre(
  linhas: readonly LinhaJogada[],
  feitos: readonly string[],
  acaso: Acaso,
): string | null {
  const inicio = feitos.join(' ');
  const pesos = new Map<string, number>();
  for (const [lances, vezes] of linhas) {
    if (inicio && !lances.startsWith(`${inicio} `)) continue;
    const proximo = lances.split(' ')[feitos.length];
    if (proximo) pesos.set(proximo, (pesos.get(proximo) ?? 0) + vezes);
  }
  let sorteio = acaso() * [...pesos.values()].reduce((a, b) => a + b, 0);
  for (const [uci, peso] of pesos) {
    sorteio -= peso;
    if (sorteio <= 0) return uci;
  }
  return null;
}

/** Como contar cada traço para a pessoa. `mais` e `menos` completam "Este jogador...". */
export const TEXTO_DO_TRACO: Record<
  Traco,
  { nome: string; mais: string; menos: string; unidade: 'por partida' | 'por cento' | 'lances' }
> = {
  trocas: {
    nome: 'Trocas de peças até o lance 25',
    mais: 'Troca mais peças',
    menos: 'Troca menos peças',
    unidade: 'por partida',
  },
  damas: {
    nome: 'Damas fora até o lance 25',
    mais: 'Joga mais sem as damas',
    menos: 'Mantém mais as damas',
    unidade: 'por cento',
  },
  entrega: {
    nome: 'Jogou com material a menos',
    mais: 'Joga mais com material a menos',
    menos: 'Quase não fica com material a menos',
    unidade: 'por cento',
  },
  grande: {
    nome: 'Roque grande',
    mais: 'Faz mais o roque grande',
    menos: 'Faz menos o roque grande',
    unidade: 'por cento',
  },
  opostos: {
    nome: 'Roques em lados opostos',
    mais: 'Roca mais do lado oposto ao rival',
    menos: 'Evita roques opostos',
    unidade: 'por cento',
  },
  tempestade: {
    nome: 'Avanços de peão contra o rei rocado',
    mais: 'Avança mais peões contra o rei',
    menos: 'Avança menos peões contra o rei',
    unidade: 'por partida',
  },
  xeques: {
    nome: 'Xeques a cada 40 lances',
    mais: 'Dá mais xeques',
    menos: 'Dá menos xeques',
    unidade: 'por partida',
  },
  frente: {
    nome: 'Lances no campo do rival, do 11 ao 30',
    mais: 'Joga mais no campo do rival',
    menos: 'Joga mais no próprio campo',
    unidade: 'por cento',
  },
  bispos: {
    nome: 'Par de bispos contra quem não tem, no lance 25',
    mais: 'Fica mais com o par de bispos',
    menos: 'Fica menos com o par de bispos',
    unidade: 'por cento',
  },
  final: {
    nome: 'Partidas que chegam ao final',
    mais: 'Chega mais ao final',
    menos: 'Decide mais antes do final',
    unidade: 'por cento',
  },
  duracao: {
    nome: 'Duração da partida',
    mais: 'Joga partidas mais longas',
    menos: 'Joga partidas mais curtas',
    unidade: 'lances',
  },
};

export type Marca = { traco: Traco; diferenca: number };

/** Só o que passa do acaso: três erros-padrão e um décimo do desvio entre partidas. */
export function marcasDe(perfil: Perfil, base: Perfil, erros = 3): Marca[] {
  const diferencas = comparar(perfil, base);
  return TRACOS.flatMap((traco) => {
    const diferenca = diferencas[traco];
    const limite = Math.max(0.1, erros / Math.sqrt(Math.max(1, perfil[traco].n)));
    return Math.abs(diferenca) >= limite ? [{ traco, diferenca }] : [];
  }).sort((a, b) => Math.abs(b.diferenca) - Math.abs(a.diferenca));
}

/** Quanto dois jogadores fogem da média na mesma direção, de -1 a 1. */
function semelhanca(a: Diferencas, b: Diferencas): number {
  let [soma, aa, bb] = [0, 0, 0];
  for (const t of TRACOS) {
    soma += a[t] * b[t];
    aa += a[t] ** 2;
    bb += b[t] ** 2;
  }
  return aa && bb ? soma / Math.sqrt(aa * bb) : 0;
}

export const PARTIDAS_PARA_ESTILO = 20;

export type EstiloDaPessoa = {
  faixa: number;
  perfil: Perfil;
  base: Perfil;
  /** O que passa do acaso na comparação com jogadores da mesma faixa. */
  marcas: Marca[];
  /** Vazio quando nada passa do acaso. `emComum` é a prova de cada sugestão. */
  parecidos: { id: string; emComum: Marca[] }[];
};

/**
 * Compara a pessoa com jogadores da faixa dela e cruza a direção das diferenças com a dos mestres.
 * Mestre sem nenhum traço em comum não aparece, mesmo que seja o mais próximo.
 */
export function encontrarEstilo(
  partidas: readonly Medidas[],
  rating: number,
  { mestres, base, amadores }: Estilos,
): EstiloDaPessoa | null {
  if (partidas.length < PARTIDAS_PARA_ESTILO) return null;
  const faixa = amadores.findLast((a) => rating >= a.de) ?? amadores[0];
  if (!faixa) return null;
  const perfil = resumir(partidas);
  const minhas = comparar(perfil, faixa.perfil);
  const marcas = marcasDe(perfil, faixa.perfil, 2);
  const parecidos = Object.entries(mestres)
    .filter(([id]) => !NAO_SE_DISTINGUEM.has(id))
    .map(([id, m]) => {
      const dele = marcasDe(m.perfil, base);
      return {
        id,
        nota: semelhanca(minhas, comparar(m.perfil, base)),
        emComum: marcas.filter((a) =>
          dele.some(
            (b) => b.traco === a.traco && Math.sign(b.diferenca) === Math.sign(a.diferenca),
          ),
        ),
      };
    })
    .filter((p) => p.nota > 0 && p.emComum.length)
    .sort((a, b) => b.nota - a.nota)
    .slice(0, 3)
    .map(({ id, emComum }) => ({ id, emComum }));
  return { faixa: faixa.de, perfil, base: faixa.perfil, marcas, parecidos };
}

/** Partida em que a pessoa joga pelo mestre. */
export type PartidaParaAdivinhar = {
  id: string;
  /** Dono do lado que a pessoa joga. Nulo quando não está entre os mestres do app. */
  mestre: string | null;
  heroi: string;
  cor: Cor;
  brancas: string;
  pretas: string;
  quando: string;
  /** Endereço da fonte, ou a seção do livro. */
  fonte: string;
};

const LIVRO = 'chess-fundamentals';
const DONOS: Record<string, string> = {
  Morphy: 'morphy',
  Steinitz: 'steinitz',
  Lasker: 'lasker',
  Nimzowitsch: 'nimzowitsch',
  Capablanca: 'capablanca',
};
const donoDe = (nome: string) =>
  Object.entries(DONOS).find(([sobrenome]) => nome.includes(sobrenome))?.[1] ?? null;

export function partidasParaAdivinhar(
  secoes: readonly { id: string; detalhe?: string }[],
): PartidaParaAdivinhar[] {
  const comentadas = PARTIDAS.map((p): PartidaParaAdivinhar => {
    const heroi = p.cor === 'white' ? p.brancas : p.pretas;
    const { id, cor, brancas, pretas, quando, fonte } = p;
    return { id, mestre: donoDe(heroi), heroi, cor, brancas, pretas, quando, fonte };
  });
  const doLivro = secoes.flatMap((s): PartidaParaAdivinhar[] => {
    const lido = /^(.+?) x (.+?), (.+)$/.exec(s.detalhe ?? '');
    if (!/^p\d+$/.test(s.id) || !lido) return [];
    const [, brancas = '', pretas = '', quando = ''] = lido;
    const cor: Cor = brancas.includes('Capablanca') ? 'white' : 'black';
    return [
      {
        id: `livro-${s.id}`,
        mestre: 'capablanca',
        heroi: 'José Raúl Capablanca',
        cor,
        brancas,
        pretas,
        quando,
        fonte: `#/biblioteca/livro/${LIVRO}/${s.id}`,
      },
    ];
  });
  return [...comentadas, ...doLivro];
}

/** Lances da partida em SAN e o que a fonte comenta depois de cada um. */
export type ParaAdivinhar = { sans: string[]; notas: Record<number, string> };

export function lancesDaComentada(id: string): ParaAdivinhar | null {
  const p = PARTIDAS.find((x) => x.id === id);
  return p ? { sans: p.lances.split(' '), notas: p.notas } : null;
}

/** Tira do livro a linha da partida e os comentários do autor, sem as variantes. */
export function lancesDoLivro(livro: Livro, secao: string): ParaAdivinhar | null {
  const s = livro.secoes.find((x) => x.id === secao);
  if (!s) return null;
  const sans: string[] = [];
  const notas: Record<number, string> = {};
  let ultimo = -1;
  let ramo: number | undefined;
  for (const b of livro.blocos.slice(s.de, s.ate)) {
    if (b.t === 'lances' && b.arvore !== undefined && (ramo ?? b.arvore) === b.arvore) {
      ramo = b.arvore;
      const nos = livro.arvores[ramo]?.nos ?? [];
      for (const [, achado] of b.pt.matchAll(/\[\[(\d+)/g)) {
        const no = nos[Number(achado)];
        if (no?.[0] !== ultimo) continue;
        ultimo = Number(achado);
        sans.push(no[2]);
      }
    } else if (b.t === 'p' && sans.length) {
      const nos = livro.arvores[b.arvore ?? -1]?.nos ?? [];
      const texto = semMarcas(b.pt, (no) => nos[no]?.[2] ?? '');
      const em = sans.length - 1;
      notas[em] = notas[em] ? `${notas[em]} ${texto}` : texto;
    }
  }
  return { sans, notas };
}
