import type { EventoGravado, Incomodo } from './eventos.ts';
import {
  type Estado,
  type Habilidade,
  HABILIDADES,
  montarMapa,
  type NoMapa,
  provasDosEventos,
} from './mapa.ts';
import { type Sondagem, SONDADAS, sondagensDe } from './sondagem.ts';

/** O que precisa vir antes. Quem ainda erra a base ganha pouco com o passo seguinte. */
export const PRE_REQUISITOS: Partial<Record<Habilidade, Habilidade>> = {
  'peca-de-graca': 'conferir-casa',
  garfo: 'conferir-casa',
  linha: 'conferir-casa',
  descoberto: 'linha',
  presa: 'peca-de-graca',
  'mate-em-varios': 'mate-em-1',
  'prever-golpe': 'ver-ameaca',
  'posicao-calma': 'proteger-pecas',
  'usar-vantagem': 'conferir-casa',
  'final-com-pecas': 'final-de-peoes',
};

const DO_INCOMODO: Record<Incomodo, readonly Habilidade[]> = {
  'entrego-pecas': ['conferir-casa', 'proteger-pecas', 'ver-ameaca'],
  'nao-vejo-taticas': ['garfo', 'linha', 'peca-de-graca', 'mate-em-1'],
  'sem-plano': ['posicao-calma', 'usar-vantagem'],
  aberturas: ['sair-da-abertura'],
  finais: ['final-de-peoes', 'final-com-pecas'],
  tempo: ['relogio'],
  'nao-sei': [],
};

/** Quão longe de "Firme". Sem resposta fica no meio: pode ser que a pessoa já saiba. */
const DISTANCIA: Record<Estado, number> = {
  treinar: 1,
  oscila: 0.7,
  revisar: 0.5,
  'nao-sei': 0.4,
  'indo-bem': 0.25,
  firme: 0,
};

export type MotivoDeEstudo =
  | { tipo: 'custo'; partidas: number }
  | { tipo: 'estado'; estado: Estado }
  | { tipo: 'incomodo' }
  | { tipo: 'sondagem' }
  | { tipo: 'base'; de: Habilidade };
export type Prioridade = {
  habilidade: Habilidade;
  pontos: number;
  estado: Estado;
  motivos: MotivoDeEstudo[];
};

const DIA = 86_400_000;
/** Erro de dois meses atrás já não diz muito. */
const RECENTE = 60 * DIA;
/** Partidas com o mesmo erro para o custo chegar ao máximo. */
const CUSTO_CHEIO = 4;

/** Partidas recentes em que a habilidade falhou. */
export const partidasQueCustou = (no: NoMapa, agora: number): number =>
  new Set(
    no.provas
      .filter((p) => p.contexto === 'partida' && !p.acertou && agora - p.quando < RECENTE)
      .map((p) => p.fonte),
  ).size;

/** Do que mais vale estudar ao que menos vale, com o motivo de cada um. */
export function prioridades(
  mapa: readonly NoMapa[],
  agora: number,
  outros: { incomodos?: readonly Incomodo[]; sondagem?: Sondagem | undefined } = {},
): Prioridade[] {
  const estados = new Map(mapa.map((x) => [x.habilidade, x.estado]));
  const declaradas = new Set((outros.incomodos ?? []).flatMap((i) => DO_INCOMODO[i]));
  const { sondagem } = outros;
  const emBaixa = new Set<Habilidade>(
    sondagem ? SONDADAS.filter((h) => sondagem.nivel - sondagem.niveis[h].nivel >= 100) : [],
  );
  const lista = mapa.map((no): Prioridade => {
    const { habilidade, estado } = no;
    const motivos: MotivoDeEstudo[] = [];
    const custou = partidasQueCustou(no, agora);
    let valor = 3 * Math.min(1, custou / CUSTO_CHEIO) + 2 * DISTANCIA[estado];
    if (custou) motivos.push({ tipo: 'custo', partidas: custou });
    if (estado === 'treinar' || estado === 'oscila' || estado === 'revisar') {
      motivos.push({ tipo: 'estado', estado });
    }
    if (estado === 'firme') return { habilidade, estado, pontos: 0, motivos };
    if (declaradas.has(habilidade)) {
      valor += 1;
      motivos.push({ tipo: 'incomodo' });
    }
    if (emBaixa.has(habilidade)) {
      valor += 0.6;
      motivos.push({ tipo: 'sondagem' });
    }
    const base = PRE_REQUISITOS[habilidade];
    if (base && estados.get(base) === 'treinar') valor *= 0.4;
    // Base do que incomoda, sem outro motivo próprio.
    const depende = mapa.find(
      (x) =>
        PRE_REQUISITOS[x.habilidade] === habilidade &&
        x.estado === 'treinar' &&
        estado === 'treinar',
    );
    if (depende) motivos.push({ tipo: 'base', de: depende.habilidade });
    return { habilidade, estado, pontos: valor, motivos };
  });
  // Empate: a ordem das habilidades vai da base ao avançado.
  const ordem = Object.keys(HABILIDADES);
  return lista.sort(
    (a, b) => b.pontos - a.pontos || ordem.indexOf(a.habilidade) - ordem.indexOf(b.habilidade),
  );
}

/** Meia-noite da segunda-feira desta semana, no fuso do aparelho. */
export function comecoDaSemana(agora: number): number {
  const d = new Date(agora);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime();
}

export type TemaDaSemana = Prioridade & {
  /** A pessoa trocou a sugestão. */
  escolhido: boolean;
  /** As próximas da fila, para trocar. */
  outros: Prioridade[];
};

/**
 * Sai dos eventos até segunda-feira, para não trocar no meio da semana. Responder às perguntas ou
 * terminar uma sondagem atualiza a escolha, e a pessoa pode trocar quando quiser.
 */
export function temaDaSemana(eventos: readonly EventoGravado[], agora: number): TemaDaSemana {
  const segunda = comecoDaSemana(agora);
  const daSemana = eventos.filter((e) => e.quando >= segunda && e.quando <= agora);
  const corte = Math.max(
    segunda,
    ...daSemana
      .filter((e) => e.tipo === 'conversa-inicial' || e.tipo === 'sondagem-terminada')
      .map((e) => e.quando),
  );
  const ler = (ate: number) => {
    const antes = eventos.filter((e) => e.quando <= ate);
    const conversa = antes
      .filter((e) => e.tipo === 'conversa-inicial')
      .reduce<Extract<EventoGravado, { tipo: 'conversa-inicial' }> | null>(
        (a, e) => (!a || e.quando >= a.quando ? e : a),
        null,
      );
    const mapa = montarMapa(provasDosEventos(antes), ate);
    return {
      sabe: mapa.some((x) => x.estado !== 'nao-sei'),
      lista: prioridades(mapa, ate, {
        incomodos: conversa?.respostas.incomodos ?? [],
        sondagem: sondagensDe(antes).at(-1),
      }),
    };
  };
  const fixa = ler(corte);
  // Quem começou agora não espera a outra segunda para o plano usar o que já apareceu.
  const { lista } = fixa.sabe ? fixa : ler(agora);
  const troca = daSemana
    .filter((e) => e.tipo === 'tema-escolhido')
    .sort((a, b) => a.quando - b.quando)
    .at(-1);
  const escolhida = troca && lista.find((p) => p.habilidade === troca.habilidade);
  const tema = escolhida ?? (lista[0] as Prioridade);
  return {
    ...tema,
    escolhido: !!escolhida,
    outros: lista.filter((p) => p !== tema && p.pontos > 0).slice(0, 5),
  };
}
