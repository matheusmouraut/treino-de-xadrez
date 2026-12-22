import {
  type Avaliacao,
  chance,
  comentarLance,
  type Comentario,
  comVezDe,
  type Cor,
  dicas,
  houveVirada,
  lerAmeaca,
  paradaDoPlano,
  Partida,
  type Plano,
  planoPorId,
  planosPossiveis,
  proximoPasso,
} from '@xadrez/core';
import type { Stockfish } from '@xadrez/motores';

/** Plano que perde mais que isto não é oferecido, e plano em curso espera. */
export const PERDA_MAXIMA = 5;
/** A conferência na partida é rápida e oscila. A folga garante o limite com mais tempo. */
const FOLGA = 2;

export type Aviso =
  | { tipo: 'meu-erro'; comentario: Comentario | null; lance: string; perda: number }
  | { tipo: 'chance' }
  | { tipo: 'ameaca'; texto: string; casas: string[] };

export type SituacaoDoPlano =
  | { tipo: 'nenhum' }
  | { tipo: 'seguindo'; plano: Plano; passo: string; indice: number; total: number }
  /** O plano ainda vale, mas o próximo passo agora custaria caro. */
  | { tipo: 'espera'; plano: Plano; ameaca: boolean }
  | { tipo: 'acabou'; plano: Plano; motivo: 'concluido' | 'mudou' };

export type Conselho = {
  /** Posição a que se refere: o número de meios-lances da partida. */
  em: number;
  aviso: Aviso | null;
  dicas: [string, string, string, string] | null;
  situacao: SituacaoDoPlano;
  /** Até três ideias, todas conferidas pelo motor. */
  ofertas: Plano[];
  /** Hora de pensar em plano novo. */
  virada: boolean;
};

export type Analista = Pick<Stockfish, 'analisar'>;

const TETO = { posicao: 1500, ameaca: 200, lance: 250, plano: 3000 };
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
  pedido: { partida: Partida; cor: Cor; planoId: string | null; sinal?: AbortSignal },
): Promise<Conselho> {
  const { partida, cor, planoId, sinal } = pedido;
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

  const avaliacao = await livre.analisar({
    fenInicial,
    lances: ucis,
    linhas: 2,
    tetoMs: TETO.posicao,
    nos: NOS.posicao,
    profundidade: 24,
  });
  const melhor = avaliacao[0];
  const topo = melhor ? chance(melhor.nota) : 50;

  const posicaoDele = comVezDe(posicao, cor === 'white' ? 'black' : 'white');
  const linhaDele =
    posicaoDele && !posicaoDele.isEnd()
      ? ((await ver([], 1, TETO.ameaca, Partida.daPosicao(posicaoDele).fenInicial))[0]?.lances ??
        [])
      : [];
  const ameaca = posicaoDele && linhaDele.length ? lerAmeaca(posicaoDele, linhaDele) : null;

  const aviso =
    (await avisoDosUltimosLances(partida, topo, ver)) ??
    (ameaca && { tipo: 'ameaca' as const, texto: ameaca.texto, casas: ameaca.casas });

  const n = partida.lances.length;
  const anterior = partida.posicoes[n - 2];
  const ofertas = await conferirPlanos(livre, partida, cor, topo);
  return {
    em: n,
    aviso,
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

/** Compara o último lance da pessoa e o do adversário com o que o motor faria. */
async function avisoDosUltimosLances(
  partida: Partida,
  topo: number,
  ver: (lances: string[], linhas: number, tetoMs: number) => Promise<Avaliacao>,
): Promise<Aviso | null> {
  const { ucis } = partida;
  const n = ucis.length;
  if (n < 1) return null;
  const depoisDoMeu = await ver(ucis.slice(0, n - 1), 1, TETO.lance);
  if (!depoisDoMeu[0]) return null;
  const minhaChance = 100 - chance(depoisDoMeu[0].nota);
  if (n >= 2) {
    const antes = await ver(ucis.slice(0, n - 2), 1, TETO.lance);
    const uci = ucis[n - 2] as string;
    const linha = antes[0];
    const perda = linha && linha.lances[0] !== uci ? chance(linha.nota) - minhaChance : 0;
    // Se o adversário não aproveitou, a chance dele já passou.
    if (linha && perda > 10 && topo - minhaChance < 10) {
      const anterior = partida.ate(n - 2);
      return {
        tipo: 'meu-erro',
        lance: partida.lances[n - 2]?.san ?? uci,
        perda,
        comentario: comentarLance({
          antes: anterior.posicao,
          lance: {
            uci,
            cor: anterior.vez,
            classe: 'erro',
            perda,
            antes: chance(linha.nota),
            depois: minhaChance,
          },
          melhor: linha.lances,
          resposta: depoisDoMeu[0].lances,
        }),
      };
    }
  }
  return topo - minhaChance > 10 && topo >= 45 ? { tipo: 'chance' } : null;
}
