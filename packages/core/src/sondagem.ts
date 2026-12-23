import type { EventoGravado } from './eventos.ts';
import type { Habilidade } from './mapa.ts';

/**
 * Sondagem: poucas posições, cada uma escolhida para reduzir a maior dúvida. Serve para a
 * descoberta inicial e para a conferência mensal. Não muda o mapa: dá um nível e pistas.
 */
export const SONDADAS = [
  'mate-em-1',
  'peca-de-graca',
  'garfo',
  'linha',
  'descoberto',
  'presa',
  'mate-em-varios',
  'posicao-calma',
  'final-de-peoes',
  'final-com-pecas',
] as const satisfies readonly Habilidade[];
export type Sondada = (typeof SONDADAS)[number];

export type RespostaDeSondagem = { habilidade: Sondada; rating: number; acertou: boolean };
export type Medida = { nivel: number; desvio: number };
export type Sondagem = Medida & { niveis: Record<Sondada, Medida> };

export const MAXIMO_DE_PERGUNTAS = 20;
/** Abaixo disto na margem geral, outra posição ensina pouco. */
const DESVIO_BASTA = 105;
/** Quanto o nível geral pode estar longe do palpite, e cada habilidade longe do geral. */
const GERAL = 350;
const PROPRIO = 200;
const ESCALA = 400 / Math.LN10;
const N = SONDADAS.length;

type Conta = { media: number[]; cov: number[][] };

/** Uma passada por todas as respostas, com a curva de acerto aproximada em volta de `centro`. */
function passar(
  palpite: number,
  respostas: readonly RespostaDeSondagem[],
  centro: readonly number[],
): Conta {
  const media = SONDADAS.map(() => palpite);
  const cov = SONDADAS.map((_, i) =>
    SONDADAS.map((_, j) => GERAL ** 2 + (i === j ? PROPRIO ** 2 : 0)),
  );
  for (const r of respostas) {
    const i = SONDADAS.indexOf(r.habilidade);
    const coluna = cov.map((linha) => linha[i] as number);
    const meio = centro[i] as number;
    const p = 1 / (1 + Math.exp((r.rating - meio) / ESCALA));
    const informa = (p * (1 - p)) / ESCALA ** 2;
    const divisor = 1 + (coluna[i] as number) * informa;
    const falta = ((r.acertou ? 1 : 0) - p) / ESCALA + informa * (meio - (media[i] as number));
    for (let a = 0; a < N; a++) {
      const peso = (coluna[a] as number) / divisor;
      const linha = cov[a] as number[];
      media[a] = (media[a] as number) + peso * falta;
      for (let b = 0; b < N; b++) {
        linha[b] = (linha[b] as number) - peso * informa * (coluna[b] as number);
      }
    }
  }
  return { media, cov };
}

/** Repete a passada até o centro parar: todas as respostas pesam juntas, em qualquer ordem. */
function contar(palpite: number, respostas: readonly RespostaDeSondagem[]): Conta {
  let centro: number[] = SONDADAS.map(() => palpite);
  for (let volta = 1; ; volta++) {
    const conta = passar(palpite, respostas, centro);
    const andou = Math.max(...conta.media.map((m, i) => Math.abs(m - (centro[i] as number))));
    if (andou < 0.5 || volta === 12) return conta;
    // Passo curto: um salto grande cairia onde a curva é quase reta.
    centro = conta.media.map((m, i) => {
      const c = centro[i] as number;
      return c + Math.max(-300, Math.min(300, m - c));
    });
  }
}

const desvioGeral = (cov: number[][]) =>
  Math.sqrt(cov.reduce((a, linha) => a + linha.reduce((x, y) => x + y, 0), 0)) / N;

export function lerSondagem(palpite: number, respostas: readonly RespostaDeSondagem[]): Sondagem {
  const { media, cov } = contar(palpite, respostas);
  const soma = (v: readonly number[]) => v.reduce((a, b) => a + b, 0);
  return {
    nivel: Math.round(soma(media) / N),
    desvio: Math.round(desvioGeral(cov)),
    niveis: Object.fromEntries(
      SONDADAS.map((h, i) => [
        h,
        {
          nivel: Math.round(media[i] as number),
          desvio: Math.round(Math.sqrt(cov[i]?.[i] as number)),
        },
      ]),
    ) as Record<Sondada, Medida>,
  };
}

/** A próxima posição, ou nulo quando já não se aprende nada útil. */
export function proximaPergunta(
  palpite: number,
  respostas: readonly RespostaDeSondagem[],
): { habilidade: Sondada; rating: number } | null {
  if (respostas.length >= MAXIMO_DE_PERGUNTAS) return null;
  const vezes = SONDADAS.map((h) => respostas.filter((r) => r.habilidade === h).length);
  const menos = Math.min(...vezes);
  const { media, cov } = contar(palpite, respostas);
  if (menos >= 1 && desvioGeral(cov) <= DESVIO_BASTA) return null;
  const ultima = respostas.at(-1)?.habilidade;
  let melhor = -1;
  let ganho = -1;
  SONDADAS.forEach((h, i) => {
    // Nenhuma habilidade repete antes de todas aparecerem.
    if (h === ultima || (vezes[i] as number) > menos) return;
    const g = (cov[i] as number[]).reduce((a, v) => a + v * v, 0) / (cov[i]?.[i] as number);
    if (g > ganho + 1e-6) [melhor, ganho] = [i, g];
  });
  if (melhor < 0) return null;
  return { habilidade: SONDADAS[melhor] as Sondada, rating: Math.round(media[melhor] as number) };
}

/** As respostas dadas desde a última sondagem terminada. Permite parar e continuar outro dia. */
export function respostasEmAberto(eventos: readonly EventoGravado[]): RespostaDeSondagem[] {
  const emOrdem = [...eventos].sort((a, b) => a.quando - b.quando);
  const fim = emOrdem.findLastIndex((e) => e.tipo === 'sondagem-terminada');
  return emOrdem.slice(fim + 1).flatMap((e) => {
    if (e.tipo !== 'exercicio-feito' || e.modo !== 'sondagem' || e.rating === null) return [];
    const habilidade = SONDADAS.find((h) => h === e.sondada);
    return habilidade
      ? [{ habilidade, rating: e.rating, acertou: e.acertou && e.dicas === 0 }]
      : [];
  });
}

const Z = 1.28;
/** Só diz que mudou quando a diferença passa da margem das duas medidas juntas. */
export function compararMedidas(antes: Medida, depois: Medida): 'subiu' | 'desceu' | 'igual' {
  const diferenca = depois.nivel - antes.nivel;
  if (Math.abs(diferenca) <= Z * Math.hypot(antes.desvio, depois.desvio)) return 'igual';
  return diferenca > 0 ? 'subiu' : 'desceu';
}

const DIA = 86_400_000;
export const DIAS_ENTRE_CONFERENCIAS = 28;
export type SondagemGravada = Extract<EventoGravado, { tipo: 'sondagem-terminada' }>;
export const sondagensDe = (eventos: readonly EventoGravado[]): SondagemGravada[] =>
  eventos
    .filter((e): e is SondagemGravada => e.tipo === 'sondagem-terminada')
    .sort((a, b) => a.quando - b.quando);

/** Dias até a próxima conferência. Zero quando já pode, nulo antes da descoberta. */
export function diasAteConferir(eventos: readonly EventoGravado[], agora: number): number | null {
  const ultima = sondagensDe(eventos).at(-1);
  if (!ultima) return null;
  return Math.max(0, Math.ceil(DIAS_ENTRE_CONFERENCIAS - (agora - ultima.quando) / DIA));
}
