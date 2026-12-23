import { type LivroDeNomes, reconhecerAbertura } from '@xadrez/content';
import {
  analisarPartida,
  type Avaliacao,
  chance,
  comVezDe,
  type Cor,
  dicas,
  ehRetomada,
  houveVirada,
  instruir,
  type Instrucao,
  lerAmeaca,
  paradaDoPlano,
  Partida,
  type Plano,
  planoPorId,
  planosPossiveis,
  proximoPasso,
} from '@xadrez/core';
import type { Stockfish } from '@xadrez/motores';
import { notaDaAbertura } from '../revisao/notas.ts';

/** Plano que perde mais que isto não é oferecido, e plano em curso espera. */
export const PERDA_MAXIMA = 5;
/** A conferência na partida é rápida e oscila. A folga garante o limite com mais tempo. */
const FOLGA = 2;

export type Aviso =
  | { tipo: 'meu-erro'; lance: string; perda: number }
  | { tipo: 'chance' }
  | { tipo: 'ameaca'; texto: string; casas: string[] };

export type SituacaoDoPlano =
  | { tipo: 'nenhum' }
  | { tipo: 'seguindo'; plano: Plano; passo: string; indice: number; total: number }
  /** O plano ainda vale, mas o próximo passo agora custaria caro. */
  | { tipo: 'espera'; plano: Plano; ameaca: boolean }
  | { tipo: 'acabou'; plano: Plano; motivo: 'concluido' | 'mudou' };

/** O que um lance fez, com a casa de chegada para o selo no tabuleiro. */
export type Parecer = Instrucao & { indice: number; casa: string };

export type Falas = {
  /** Posição a que se refere: o número de meios-lances da partida. */
  em: number;
  aviso: Aviso | null;
  /** O último lance da pessoa e o do adversário. */
  meu: Parecer | null;
  dele: Parecer | null;
};

export type Conselho = Falas & {
  dicas: [string, string, string, string] | null;
  situacao: SituacaoDoPlano;
  /** Até três ideias, todas conferidas pelo motor. */
  ofertas: Plano[];
  /** Hora de pensar em plano novo. */
  virada: boolean;
};

export type Analista = Pick<Stockfish, 'analisar'>;

const TETO = { posicao: 1500, ameaca: 200, lance: 500, plano: 3000 };
/** Planos são conferidos por quantidade de cálculo. O teto de tempo só segura aparelho muito lento. */
export const NOS = { posicao: 300_000, plano: 200_000 };

/** Planos em que algum lance do próximo passo perde até cinco pontos. No máximo três. */
export async function conferirPlanos(
  motor: Analista,
  partida: Partida,
  cor: Cor,
  topo: number,
  candidatos = planosPossiveis(partida.posicao, cor),
): Promise<Plano[]> {
  if (!candidatos.length) return [];
  const medir = async (soEstes?: string[]) => {
    const [linha] = await motor.analisar({
      fenInicial: partida.fenInicial,
      lances: partida.ucis,
      linhas: 1,
      tetoMs: TETO.plano,
      nos: NOS.plano,
      profundidade: 24,
      ...(soEstes && { soEstes }),
    });
    return linha ? chance(linha.nota) : null;
  };
  // O melhor lance é medido com o mesmo cálculo dos planos. Senão a comparação favorece um lado.
  const melhor = Math.max(topo, (await medir()) ?? 0);
  const bons: Plano[] = [];
  for (const { plano, lances } of candidatos) {
    if (bons.length === 3) break;
    const nota = await medir(lances);
    if (nota !== null && melhor - nota <= PERDA_MAXIMA - FOLGA) bons.push(plano);
  }
  return bons;
}

/** Tudo o que o professor tem a dizer quando chega a vez da pessoa. */
export async function pensar(
  motor: Analista,
  pedido: {
    partida: Partida;
    cor: Cor;
    planoId: string | null;
    sinal?: AbortSignal;
    livro?: LivroDeNomes | null;
    /** O que já foi calculado nesta partida, por posição. A vez seguinte aproveita. */
    memoria?: Map<string, Avaliacao>;
    /** As falas ficam prontas antes de os planos serem conferidos. */
    aoFalar?: (falas: Falas) => void;
  },
): Promise<Conselho> {
  const { partida, cor, planoId, sinal, memoria = new Map<string, Avaliacao>() } = pedido;
  const { posicao, fenInicial, ucis } = partida;
  // Quem jogou não espera: o que falta da análise é largado e o adversário usa o motor.
  const livre: Analista = {
    analisar: async (p) => {
      sinal?.throwIfAborted();
      return motor.analisar(p);
    },
  };
  const ver = (lances: string[], linhas: number, tetoMs: number, fen = fenInicial) =>
    livre.analisar({ fenInicial: fen, lances, linhas, tetoMs });

  const lembrar = async (lances: string[], tetoMs: number) => {
    const chave = lances.join(' ');
    const guardada = memoria.get(chave);
    if (guardada) return guardada;
    const nova = await livre.analisar({
      fenInicial,
      lances,
      linhas: 2,
      tetoMs,
      nos: NOS.posicao,
      profundidade: 24,
    });
    memoria.set(chave, nova);
    return nova;
  };
  const avaliacao = await lembrar(ucis, TETO.posicao);
  const melhor = avaliacao[0];
  const topo = melhor ? chance(melhor.nota) : 50;

  const posicaoDele = comVezDe(posicao, cor === 'white' ? 'black' : 'white');
  const linhaDele =
    posicaoDele && !posicaoDele.isEnd()
      ? ((await ver([], 1, TETO.ameaca, Partida.daPosicao(posicaoDele).fenInicial))[0]?.lances ??
        [])
      : [];
  const ameaca = posicaoDele && linhaDele.length ? lerAmeaca(posicaoDele, linhaDele) : null;

  const n = partida.lances.length;
  const depoisDoMeu = n >= 1 ? await lembrar(ucis.slice(0, n - 1), TETO.lance) : [];
  const antesDoMeu = n >= 2 ? await lembrar(ucis.slice(0, n - 2), TETO.lance) : [];
  const { meu, dele } = pareceres(partida, [antesDoMeu, depoisDoMeu, avaliacao], pedido.livro);
  const aviso =
    avisoDosUltimosLances(partida, topo, antesDoMeu, depoisDoMeu) ??
    (ameaca && { tipo: 'ameaca' as const, texto: ameaca.texto, casas: ameaca.casas });
  const falas: Falas = { em: n, aviso, meu, dele };
  pedido.aoFalar?.(falas);

  const anterior = partida.posicoes[n - 2];
  const ofertas = await conferirPlanos(livre, partida, cor, topo);
  return {
    ...falas,
    dicas: melhor?.lances.length ? dicas(posicao, melhor.lances) : null,
    situacao: situacaoDoPlano(partida, cor, planoId, ofertas, !!ameaca),
    ofertas,
    virada: !!anterior && houveVirada(anterior, posicao, cor),
  };
}

function situacaoDoPlano(
  partida: Partida,
  cor: Cor,
  planoId: string | null,
  ofertas: Plano[],
  ameaca: boolean,
): SituacaoDoPlano {
  const plano = planoId ? planoPorId(planoId) : null;
  if (!plano) return { tipo: 'nenhum' };
  const motivo = paradaDoPlano(plano, partida.posicao, cor);
  if (motivo) return { tipo: 'acabou', plano, motivo };
  const proximo = proximoPasso(plano, partida.posicao, cor);
  if (!proximo || !ofertas.includes(plano)) return { tipo: 'espera', plano, ameaca };
  const { passo, indice, total } = proximo;
  return { tipo: 'seguindo', plano, passo: passo.texto, indice, total };
}

/** Classe e motivo dos dois últimos lances. */
function pareceres(
  partida: Partida,
  [antesDoMeu, depoisDoMeu, agora]: [Avaliacao, Avaliacao, Avaliacao],
  livro: LivroDeNomes | null | undefined,
): { meu: Parecer | null; dele: Parecer | null } {
  const n = partida.lances.length;
  if (n < 1 || !depoisDoMeu.length) return { meu: null, dele: null };
  const naTeoria = livro ? reconhecerAbertura(partida, livro).naTeoria : 0;
  // Só o trecho dos dois lances: o resto da partida não foi avaliado aqui.
  const comeco = Math.max(0, n - 2);
  const avaliacoes = n >= 2 ? [antesDoMeu, depoisDoMeu, agora] : [depoisDoMeu, agora];
  if (!avaliacoes[0]?.length) return { meu: null, dele: null };
  const trecho = partida.ucis
    .slice(comeco)
    .reduce((p, uci) => p.jogar(uci), Partida.nova(partida.fenEm(comeco)));
  const analisados = analisarPartida(trecho, avaliacoes, Math.max(0, naTeoria - comeco));
  const parecer = (k: number): Parecer | null => {
    const lance = analisados[k];
    if (!lance) return null;
    const indice = comeco + k;
    const classe =
      lance.classe === 'unico' && ehRetomada(partida, indice) ? 'melhor' : lance.classe;
    return {
      ...instruir({
        antes: partida.ate(indice),
        lance: { ...lance, classe },
        melhor: avaliacoes[k]?.[0]?.lances ?? [],
        // Em lance bom, a continuação do motor mostraria o que jogar agora.
        resposta: lance.perda > 5 ? (avaliacoes[k + 1]?.[0]?.lances ?? []) : [],
        nota: notaDaAbertura(partida, indice),
      }),
      indice,
      casa: lance.uci.slice(2, 4),
    };
  };
  return n >= 2 ? { meu: parecer(0), dele: parecer(1) } : { meu: null, dele: parecer(0) };
}

/** Compara o último lance da pessoa e o do adversário com o que o motor faria. */
function avisoDosUltimosLances(
  partida: Partida,
  topo: number,
  antesDoMeu: Avaliacao,
  depoisDoMeu: Avaliacao,
): Aviso | null {
  const n = partida.lances.length;
  if (!depoisDoMeu[0]) return null;
  const minhaChance = 100 - chance(depoisDoMeu[0].nota);
  const uci = partida.ucis[n - 2];
  const linha = antesDoMeu[0];
  if (uci && linha && linha.lances[0] !== uci) {
    const perda = chance(linha.nota) - minhaChance;
    // Se o adversário não aproveitou, a chance dele já passou.
    if (perda > 10 && topo - minhaChance < 10) {
      return { tipo: 'meu-erro', lance: partida.lances[n - 2]?.san ?? uci, perda };
    }
  }
  return topo - minhaChance > 10 && topo >= 45 ? { tipo: 'chance' } : null;
}
