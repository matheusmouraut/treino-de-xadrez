import type { Role } from 'chessops/types';
import { parseSquare } from 'chessops/util';
import { type Classe, type LanceAnalisado, precisao } from './analise.ts';
import { faseDe, type Fase } from './bot.ts';
import { type Cor, type Fim, type Motivo, type Partida, pontos } from './partida.ts';

export type JogoLido = {
  id: string;
  cor: Cor;
  quando: number;
  fim: Fim;
  partida: Partida;
  /** Nome completo, "Defesa Siciliana: Najdorf", ou nulo. */
  abertura: string | null;
  /** Nulo enquanto a partida não foi analisada. */
  analise: readonly LanceAnalisado[] | null;
};
export type Placar = { vitorias: number; empates: number; derrotas: number };
type PorPeca = { peca: Role; lances: number; ruins: number };
export type Estatisticas = {
  total: Placar;
  porCor: Record<Cor, Placar>;
  porAbertura: { nome: string; cor: Cor; placar: Placar; precisao: number | null }[];
  porHora: { nome: string; placar: Placar }[];
  vitoriasPor: { motivo: Motivo; vezes: number }[];
  derrotasPor: { motivo: Motivo; vezes: number }[];
  analisadas: number;
  porFase: { fase: Fase; lances: number; perda: number; ruins: number }[];
  porPeca: PorPeca[];
  classes: Partial<Record<Classe, number>>;
  /** Partidas em que a pessoa chegou a 80% de chance, e quantas dessas ela venceu. */
  vantagem: { chegou: number; venceu: number };
  /** Partidas em que ela caiu a 20% de chance, e quantas dessas não perdeu. */
  aperto: { chegou: number; salvou: number };
  /** Da mais velha para a mais nova. */
  evolucao: { id: string; quando: number; precisao: number }[];
  geniais: { id: string; lance: number; san: string; quando: number }[];
};

const zero = (): Placar => ({ vitorias: 0, empates: 0, derrotas: 0 });
const somar = (placar: Placar, p: number) => {
  if (p === 1) placar.vitorias++;
  else if (p === 0) placar.derrotas++;
  else placar.empates++;
};
export const jogadas = (p: Placar) => p.vitorias + p.empates + p.derrotas;
/** De 0 a 100, com empate valendo meio. */
export const aproveitamento = (p: Placar) =>
  jogadas(p) ? ((p.vitorias + p.empates / 2) / jogadas(p)) * 100 : 0;

const HORAS = ['Madrugada', 'Manhã', 'Tarde', 'Noite'] as const;
const media = (v: readonly number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);

function contarMotivos(jogos: readonly JogoLido[], alvo: number) {
  const vezes = new Map<Motivo, number>();
  for (const { fim, cor } of jogos) {
    if (pontos(fim.resultado, cor) !== alvo) continue;
    vezes.set(fim.motivo, (vezes.get(fim.motivo) ?? 0) + 1);
  }
  return [...vezes].map(([motivo, n]) => ({ motivo, vezes: n })).sort((a, b) => b.vezes - a.vezes);
}

/** Tudo sai das partidas gravadas. Lance de teoria não entra na conta de erros. */
export function calcularEstatisticas(jogos: readonly JogoLido[]): Estatisticas {
  const total = zero();
  const porCor = { white: zero(), black: zero() };
  const horas = HORAS.map((nome) => ({ nome, placar: zero() }));
  const aberturas = new Map<
    string,
    { nome: string; cor: Cor; placar: Placar; precisoes: number[] }
  >();
  const fases = new Map<Fase, { lances: number; perda: number; ruins: number }>();
  const pecas = new Map<Role, PorPeca>();
  const classes: Partial<Record<Classe, number>> = {};
  const vantagem = { chegou: 0, venceu: 0 };
  const aperto = { chegou: 0, salvou: 0 };
  const evolucao: Estatisticas['evolucao'] = [];
  const geniais: Estatisticas['geniais'] = [];

  for (const { id, cor, quando, fim, partida, abertura, analise } of jogos) {
    const p = pontos(fim.resultado, cor);
    somar(total, p);
    somar(porCor[cor], p);
    const hora = horas[Math.floor(new Date(quando).getHours() / 6)];
    if (hora) somar(hora.placar, p);
    const certeza = analise && precisao(analise, cor);
    if (abertura) {
      const nome = abertura.split(':')[0] as string;
      const chave = `${cor} ${nome}`;
      const a = aberturas.get(chave) ?? { nome, cor, placar: zero(), precisoes: [] };
      somar(a.placar, p);
      if (certeza !== null) a.precisoes.push(certeza);
      aberturas.set(chave, a);
    }
    if (!analise) continue;
    if (certeza !== null) evolucao.push({ id, quando, precisao: certeza });
    const meus = analise.flatMap((l, i) => (l.cor === cor ? [{ ...l, i }] : []));
    if (meus.some((l) => l.depois >= 80)) {
      vantagem.chegou++;
      if (p === 1) vantagem.venceu++;
    }
    if (meus.some((l) => l.antes <= 20)) {
      aperto.chegou++;
      if (p > 0) aperto.salvou++;
    }
    for (const { i, uci, classe, perda } of meus) {
      classes[classe] = (classes[classe] ?? 0) + 1;
      if (classe === 'genial') {
        geniais.push({ id, lance: i, san: partida.lances[i]?.san ?? uci, quando });
      }
      const posicao = partida.posicoes[i];
      const de = parseSquare(uci.slice(0, 2));
      const peca = posicao && de !== undefined ? posicao.board.get(de)?.role : undefined;
      if (classe === 'teoria' || !posicao || !peca) continue;
      const ruim = Number(perda > 10);
      const fase = faseDe(posicao);
      const f = fases.get(fase) ?? { lances: 0, perda: 0, ruins: 0 };
      fases.set(fase, { lances: f.lances + 1, perda: f.perda + perda, ruins: f.ruins + ruim });
      const q = pecas.get(peca) ?? { peca, lances: 0, ruins: 0 };
      pecas.set(peca, { peca, lances: q.lances + 1, ruins: q.ruins + ruim });
    }
  }
  const taxa = (q: PorPeca) => q.ruins / q.lances;
  return {
    total,
    porCor,
    porAbertura: [...aberturas.values()]
      .map(({ precisoes, ...a }) => ({ ...a, precisao: media(precisoes) }))
      .sort((a, b) => jogadas(b.placar) - jogadas(a.placar)),
    porHora: horas.filter((h) => jogadas(h.placar)),
    vitoriasPor: contarMotivos(jogos, 1),
    derrotasPor: contarMotivos(jogos, 0),
    analisadas: evolucao.length,
    porFase: (['abertura', 'meio', 'final'] as const).flatMap((fase) => {
      const f = fases.get(fase);
      return f ? [{ fase, ...f, perda: f.perda / f.lances }] : [];
    }),
    porPeca: [...pecas.values()].sort((a, b) => taxa(b) - taxa(a)),
    classes,
    vantagem,
    aperto,
    evolucao: evolucao.sort((a, b) => a.quando - b.quando),
    geniais: geniais.sort((a, b) => b.quando - a.quando),
  };
}
