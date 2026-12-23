import type { Color } from 'chessops/types';
import type { Avaliacao, LanceAnalisado } from './analise.ts';
import { faseDe } from './bot.ts';
import { type Comentario, fatoPrincipal, type Habito } from './comentario.ts';
import type { EventoGravado } from './eventos.ts';
import { type Fato, pecasSoltas } from './fatos.ts';
import type { Fim, Partida } from './partida.ts';
import type { Ritmo } from './relogio.ts';

/**
 * Mapa do que a pessoa sabe. Uma estimativa no estilo Elo por habilidade, com incerteza. Só entram
 * habilidades que alguma parte do app já consegue provar.
 */
export const AREAS = {
  seguranca: 'Segurança das peças',
  tatica: 'Tática',
  calculo: 'Cálculo e visão',
  aberturas: 'Aberturas',
  planos: 'Planos de meio-jogo',
  finais: 'Finais',
  tempo: 'Uso do tempo',
} as const;
export type Area = keyof typeof AREAS;

export const HABILIDADES = {
  'conferir-casa': { area: 'seguranca', nome: 'Conferir a casa de chegada' },
  'proteger-pecas': { area: 'seguranca', nome: 'Salvar peça atacada' },
  'ver-ameaca': { area: 'seguranca', nome: 'Ver a ameaça do adversário' },
  'peca-de-graca': { area: 'seguranca', nome: 'Tomar peça sem defesa' },
  'mate-em-1': { area: 'tatica', nome: 'Mate em 1' },
  garfo: { area: 'tatica', nome: 'Garfo' },
  linha: { area: 'tatica', nome: 'Cravada e espeto' },
  descoberto: { area: 'tatica', nome: 'Ataque descoberto' },
  presa: { area: 'tatica', nome: 'Peça sem saída' },
  'mate-em-varios': { area: 'calculo', nome: 'Mate em 2 ou mais' },
  'prever-golpe': { area: 'calculo', nome: 'Prever o golpe do adversário' },
  'sair-da-abertura': { area: 'aberturas', nome: 'Sair bem da abertura' },
  'posicao-calma': { area: 'planos', nome: 'Jogar posições calmas' },
  'usar-vantagem': { area: 'planos', nome: 'Vencer com vantagem' },
  'final-de-peoes': { area: 'finais', nome: 'Rei e peões' },
  'final-com-pecas': { area: 'finais', nome: 'Finais com peças' },
  relogio: { area: 'tempo', nome: 'Decidir com tempo no relógio' },
} as const satisfies Record<string, { area: Area; nome: string }>;
export type Habilidade = keyof typeof HABILIDADES;
export const LISTA_DE_HABILIDADES = Object.keys(HABILIDADES) as Habilidade[];

export type Prova = {
  habilidade: Habilidade;
  acertou: boolean;
  /** Dica, professor ligado ou lance voltado. */
  comAjuda: boolean;
  /** `revisao`: posição que a pessoa acabou de ver. `misto`: exercício com temas misturados. */
  contexto: 'partida' | 'revisao' | 'misto' | 'tema';
  /** Tudo que veio da mesma partida ou sessão conta como uma fonte. */
  fonte: string;
  quando: number;
  /** Meios-lances da partida em que se viu. */
  lances?: number[];
};

const DO_HABITO: Record<Habito, Habilidade | null> = {
  defesa: 'conferir-casa',
  'casa-atacada': 'conferir-casa',
  'ameaca-ignorada': 'proteger-pecas',
  'mate-sofrido': 'ver-ameaca',
  'tatica-sofrida': 'prever-golpe',
  'mate-perdido': 'mate-em-1',
  'tatica-perdida': null,
  'captura-perdida': 'peca-de-graca',
};
function doFato(fato: Fato): Habilidade | null {
  switch (fato.tipo) {
    case 'mate':
      return fato.em === 1 ? 'mate-em-1' : 'mate-em-varios';
    case 'peca-solta':
      return 'peca-de-graca';
    case 'cravada':
    case 'espeto':
      return 'linha';
    case 'garfo':
    case 'descoberto':
    case 'presa':
      return fato.tipo;
    default:
      return null;
  }
}
const PERDIDOS = new Set<Habito>(['mate-perdido', 'tatica-perdida', 'captura-perdida']);

/** A habilidade que um erro comentado põe à prova. */
export const habilidadeDoComentario = (c: Comentario | null): Habilidade | null =>
  !c?.habito
    ? null
    : PERDIDOS.has(c.habito) && c.fato
      ? (doFato(c.fato) ?? DO_HABITO[c.habito])
      : DO_HABITO[c.habito];

export type PartidaRevista = {
  id: string;
  partida: Partida;
  avaliacoes: readonly Avaliacao[];
  lances: readonly { lance: LanceAnalisado; comentario: Comentario | null }[];
  cor: Color;
  fim: Fim;
  ritmo: Ritmo | null;
  relogios: readonly number[];
  comAjuda: boolean;
  quando: number;
};

const media = (v: readonly number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const ACERTO = 5;
const ERRO = 10;
/** Lances próprios para "não aconteceu" valer como acerto. */
const PARTIDA_LONGA = 20;

/**
 * O que uma partida prova. No máximo uma prova por habilidade, e só da que teve chance de
 * aparecer: quem não chegou a um final não ganha nem perde nada em finais.
 */
export function provasDaPartida(p: PartidaRevista): Prova[] {
  const certos = new Map<Habilidade, number[]>();
  const errados = new Map<Habilidade, number[]>();
  const por = (mapa: Map<Habilidade, number[]>, h: Habilidade, i: number) =>
    mapa.set(h, [...(mapa.get(h) ?? []), i]);
  const poucoTempo = (i: number) => {
    const resta = p.relogios[i];
    return !!p.ritmo && resta !== undefined && resta < p.ritmo.base * 100;
  };
  const meus = p.lances.map((l, i) => ({ ...l, i })).filter(({ lance }) => lance.cor === p.cor);
  const calmos: number[] = [];
  const finais = { 'final-de-peoes': [] as number[], 'final-com-pecas': [] as number[] };
  let apressados = 0;

  for (const { lance, comentario, i } of meus) {
    const { perda, antes, uci } = lance;
    const errou = perda > ERRO;
    // Erro sem tempo é problema de tempo, não da habilidade.
    if (errou && poucoTempo(i)) {
      apressados++;
      continue;
    }
    const posicao = p.partida.posicoes[i];
    if (!posicao) continue;
    const melhor = p.avaliacoes[i]?.[0]?.lances ?? [];
    const achado = melhor.length ? (fatoPrincipal(posicao, melhor)?.fato ?? null) : null;
    const oportunidade = achado && doFato(achado);
    const culpado = errou ? habilidadeDoComentario(comentario) : null;
    if (culpado) por(errados, culpado, i);
    if (oportunidade && (uci === melhor[0] || perda <= ACERTO)) por(certos, oportunidade, i);
    const ameacada = pecasSoltas(posicao, p.cor).length > 0;
    if (ameacada && perda <= ACERTO) por(certos, 'proteger-pecas', i);

    if (antes < 15 || antes > 85) continue;
    const fase = faseDe(posicao);
    if (fase === 'final') {
      const soPeoes = posicao.board.occupied
        .diff(posicao.board.pawn)
        .diff(posicao.board.king)
        .isEmpty();
      finais[soPeoes ? 'final-de-peoes' : 'final-com-pecas'].push(perda);
    } else if (fase === 'meio' && !achado && !ameacada) calmos.push(perda);
  }

  const provas: Prova[] = [];
  const provar = (habilidade: Habilidade, acertou: boolean, lances?: number[]) =>
    provas.push({
      habilidade,
      acertou,
      comAjuda: p.comAjuda,
      contexto: 'partida',
      fonte: p.id,
      quando: p.quando,
      ...(lances?.length && { lances }),
    });

  // Estas aparecem em todo lance: o acerto é a partida longa inteira sem o erro.
  const deSempre: Habilidade[] = ['conferir-casa', 'ver-ameaca', 'prever-golpe'];
  for (const h of deSempre) {
    const erros = errados.get(h);
    if (erros) provar(h, false, erros);
    else if (meus.length >= PARTIDA_LONGA) provar(h, true);
  }
  for (const h of LISTA_DE_HABILIDADES) {
    if (deSempre.includes(h)) continue;
    const [bons, ruins] = [certos.get(h) ?? [], errados.get(h) ?? []];
    if (ruins.length) provar(h, false, ruins);
    else if (bons.length) provar(h, true, bons);
  }

  const decimo = meus[9];
  if (decimo) {
    const { depois } = decimo.lance;
    if (depois >= 45) provar('sair-da-abertura', true);
    else if (depois < 35) provar('sair-da-abertura', false);
  }
  const emMedia = (h: Habilidade, perdas: number[], minimo: number) => {
    if (perdas.length < minimo) return;
    const m = media(perdas);
    if (m <= 3) provar(h, true);
    else if (m > 6) provar(h, false);
  };
  emMedia('posicao-calma', calmos, 6);
  emMedia('final-de-peoes', finais['final-de-peoes'], 5);
  emMedia('final-com-pecas', finais['final-com-pecas'], 5);

  // Três lances seguidos com grande vantagem: deveria virar vitória.
  const ganha = meus.some((_, k) => [0, 1, 2].every((d) => (meus[k + d]?.lance.antes ?? 0) >= 85));
  const venceu = p.fim.resultado === (p.cor === 'white' ? '1-0' : '0-1');
  const perdeuNoTempo = p.fim.motivo === 'tempo' && !venceu;
  if (ganha && !perdeuNoTempo) provar('usar-vantagem', venceu);
  if (p.ritmo) {
    if (perdeuNoTempo || apressados) provar('relogio', false);
    else if (meus.length >= PARTIDA_LONGA) provar('relogio', true);
  }
  return provas;
}

/**
 * Corrida mede pressa junto com o tema, volta de ciclo mede memória, e a sondagem ajusta a
 * dificuldade até a pessoa errar metade.
 */
const FORA_DO_MAPA = new Set<string>(['corrida', 'ciclo', 'sondagem']);
/** Exercícios de uma habilidade para um dia de treino virar prova. */
const POR_PROVA = 3;

/**
 * Um dia de treino é uma fonte só e dá no máximo uma prova por habilidade: cem garfos seguidos
 * não valem mais que a memória daquela tarde.
 */
function provasDosTreinos(eventos: readonly EventoGravado[]): Prova[] {
  const grupos = new Map<string, { h: Habilidade; feitos: EventoDeTreino[] }>();
  for (const e of eventos) {
    if (e.tipo !== 'exercicio-feito' || FORA_DO_MAPA.has(e.modo)) continue;
    for (const h of e.habilidades) {
      const chave = `${new Date(e.quando).toDateString()} ${h}`;
      const grupo = grupos.get(chave) ?? { h, feitos: [] };
      grupo.feitos.push(e);
      grupos.set(chave, grupo);
    }
  }
  return [...grupos].flatMap(([chave, { h, feitos }]): Prova[] => {
    const minimo = feitos.some((e) => e.modo === 'final') ? 1 : POR_PROVA;
    if (feitos.length < minimo) return [];
    const certos = feitos.filter((e) => e.acertou).length;
    const misto = feitos.filter((e) => e.modo === 'misto' || e.modo === 'revisao').length;
    return [
      {
        habilidade: h,
        acertou: certos / feitos.length >= 0.7,
        comAjuda: feitos.filter((e) => e.dicas > 0).length > feitos.length / 2,
        contexto: misto > feitos.length / 2 ? 'misto' : 'tema',
        fonte: `treino ${chave}`,
        quando: Math.max(...feitos.map((e) => e.quando)),
      },
    ];
  });
}
type EventoDeTreino = Extract<EventoGravado, { tipo: 'exercicio-feito' }>;

/** Junta as provas dos eventos gravados. */
export function provasDosEventos(eventos: readonly EventoGravado[]): Prova[] {
  const deTreino = provasDosTreinos(eventos);
  return eventos
    .flatMap((e): Prova[] => {
      if (e.tipo === 'partida-analisada') return e.provas;
      if (e.tipo !== 'momento-revisto' || !e.habilidade) return [];
      return [
        {
          habilidade: e.habilidade,
          acertou: e.acertou,
          comAjuda: e.dicas > 0 || e.tentativas > 1,
          contexto: 'revisao',
          // A mesma fonte da partida: rever o próprio erro não é uma segunda opinião.
          fonte: e.partidaId,
          quando: e.quando,
          lances: [e.lance],
        },
      ];
    })
    .concat(deTreino)
    .sort((a, b) => a.quando - b.quando);
}

export type Estado = 'nao-sei' | 'treinar' | 'oscila' | 'indo-bem' | 'firme' | 'revisar';
export type NoMapa = {
  habilidade: Habilidade;
  estado: Estado;
  /** Chance estimada de acertar, de 0 a 100, com a faixa de 80%. */
  chance: number;
  de: number;
  ate: number;
  provas: Prova[];
};

const DIA = 86_400_000;
const VARIANCIA = 2.25;
/** Quanto a incerteza cresce por dia sem prática. */
const ESQUECE = 0.03;
/** Teto da incerteza por falta de prática. Passa da inicial porque o nível antigo pode ter mudado. */
const VARIANCIA_MAXIMA = 4;
const Z = 1.28;
/** Quanto as outras habilidades da área influenciam. */
const PARTILHA = 0.4;
const sigma = (x: number) => 1 / (1 + Math.exp(-x));

/** Os valores vêm da tabela da especificação (7.1). */
function peso(p: Prova, repetiuErro: boolean): number {
  if (!p.acertou) return (repetiuErro ? 1.4 : 0.5) * (p.contexto === 'revisao' ? 0.4 : 1);
  if (p.contexto === 'revisao') return p.comAjuda ? 0.05 : 0.15;
  if (p.comAjuda) return 0.25;
  return p.contexto === 'partida' ? 1.4 : p.contexto === 'misto' ? 0.8 : 0.4;
}

type Conta = { nivel: number; variancia: number };
const envelhecer = ({ nivel, variancia }: Conta, dias: number): Conta => ({
  nivel,
  variancia: Math.min(VARIANCIA_MAXIMA, variancia + ESQUECE * Math.max(0, dias)),
});
function somar({ nivel, variancia }: Conta, acertou: boolean, w: number): Conta {
  const p = sigma(nivel);
  const nova = 1 / (1 / variancia + w * p * (1 - p));
  return { nivel: nivel + nova * w * ((acertou ? 1 : 0) - p), variancia: nova };
}
const faixa = ({ nivel, variancia }: Conta) => {
  const d = Z * Math.sqrt(variancia);
  return { de: nivel - d, ate: nivel + d };
};

const dias = (a: number, b: number) => (b - a) / DIA;
const mesmoDia = (a: number, b: number) =>
  new Date(a).toDateString() === new Date(b).toDateString();

/** O que falta para "Firme", ou lista vazia. */
export function faltaParaFirme(provas: readonly Prova[]): string[] {
  const boas = provas.filter((p) => p.acertou && !p.comAjuda && p.contexto !== 'revisao');
  const falta: string[] = [];
  const primeira = boas[0];
  if (boas.length < 3) {
    falta.push(
      boas.length === 2 ? 'mais 1 acerto sem ajuda' : `mais ${3 - boas.length} acertos sem ajuda`,
    );
  }
  if (!primeira || boas.every((p) => mesmoDia(p.quando, primeira.quando))) {
    falta.push('um acerto em outro dia');
  } else if (!boas.some((p) => dias(primeira.quando, p.quando) >= 7)) {
    falta.push('um acerto depois de sete dias');
  }
  if (boas.length >= 3 && boas.every((p) => p.contexto === 'tema')) {
    falta.push('um acerto em exercício misturado ou partida');
  }
  return falta;
}

function lerEstado(conta: Conta, vistas: readonly Prova[]): Estado {
  if (new Set(vistas.map((p) => p.fonte)).size < 2) return 'nao-sei';
  const { de, ate } = faixa(conta);
  if (ate < 0) return 'treinar';
  if (de > 0) return faltaParaFirme(vistas).length ? 'indo-bem' : 'firme';
  const fontes = new Set(vistas.map((p) => p.fonte)).size;
  const misturado = vistas.some((p) => p.acertou) && vistas.some((p) => !p.acertou);
  return fontes >= 4 && misturado ? 'oscila' : 'nao-sei';
}

function acompanhar(provas: readonly Prova[], base: number, agora: number) {
  let conta: Conta = { nivel: base, variancia: VARIANCIA };
  let estado: Estado = 'nao-sei';
  let candidato = null as { estado: Estado; fonte: string } | null;
  for (const [i, p] of provas.entries()) {
    const anterior = provas[i - 1];
    if (anterior) conta = envelhecer(conta, dias(anterior.quando, p.quando));
    const repetiu = provas.slice(0, i).some((q) => !q.acertou && q.fonte !== p.fonte);
    conta = somar(conta, p.acertou, peso(p, repetiu));
    const lido = lerEstado(conta, provas.slice(0, i + 1));
    // Mudar de estado pede duas fontes seguidas dizendo o mesmo. Uma prova só nunca basta.
    // Erro não promove, e acerto não manda para o treino.
    const combina =
      lido === 'treinar' ? !p.acertou : lido === 'oscila' || lido === 'nao-sei' || p.acertou;
    if (!combina) continue;
    if (lido === estado) candidato = null;
    else if (candidato?.estado === lido && candidato.fonte !== p.fonte) {
      estado = lido;
      candidato = null;
    } else if (candidato?.estado !== lido) candidato = { estado: lido, fonte: p.fonte };
  }
  const ultima = provas.at(-1);
  if (ultima) conta = envelhecer(conta, dias(ultima.quando, agora));
  const { de, ate } = faixa(conta);
  if ((estado === 'firme' || estado === 'indo-bem') && de <= 0) {
    // Só o tempo passou: vale revisar, não é piora.
    const recente = ultima && dias(ultima.quando, agora) < 14;
    if (!recente) estado = 'revisar';
  }
  return { estado, nivel: conta.nivel, de, ate };
}

/** Quanto cada habilidade costuma se afastar do nível geral da pessoa. */
const VARIANCIA_PROPRIA = 0.6;
/** Para prever, a memória do passado se perde mais devagar que a confiança do estado. */
const MUDA = 0.005;

/**
 * Chance de acerto na próxima prova, de 0 a 1. `unico` trata a pessoa como um rating só. `mapa`
 * parte desse nível e se afasta conforme a habilidade junta provas próprias. Não mexe nos estados,
 * que pedem mais cuidado que uma previsão.
 */
export function prever(provas: readonly Prova[], habilidade: Habilidade, agora: number) {
  const emOrdem = [...provas].sort((a, b) => a.quando - b.quando);
  const nivel = (lista: readonly Prova[], base: number, variancia: number) => {
    let conta: Conta = { nivel: base, variancia };
    let antes = lista[0]?.quando ?? agora;
    for (const p of lista) {
      conta.variancia += MUDA * Math.max(0, dias(antes, p.quando));
      conta = somar(conta, p.acertou, 1);
      antes = p.quando;
    }
    return conta.nivel;
  };
  const geral = nivel(emOrdem, 0, VARIANCIA);
  const minhas = emOrdem.filter((p) => p.habilidade === habilidade);
  return { unico: sigma(geral), mapa: sigma(nivel(minhas, geral, VARIANCIA_PROPRIA)) };
}

/** O mapa inteiro, em uma leitura só. `agora` entra porque a incerteza cresce sem prática. */
export function montarMapa(provas: readonly Prova[], agora: number): NoMapa[] {
  const emOrdem = [...provas].sort((a, b) => a.quando - b.quando);
  const daHabilidade = (h: Habilidade) => emOrdem.filter((p) => p.habilidade === h);
  const niveis = new Map(
    LISTA_DE_HABILIDADES.map((h) => [h, acompanhar(daHabilidade(h), 0, agora).nivel]),
  );
  return LISTA_DE_HABILIDADES.map((habilidade) => {
    const { area } = HABILIDADES[habilidade];
    const vizinhas = LISTA_DE_HABILIDADES.filter(
      (h) => h !== habilidade && HABILIDADES[h].area === area && daHabilidade(h).length > 0,
    );
    const base = vizinhas.length ? PARTILHA * media(vizinhas.map((h) => niveis.get(h) ?? 0)) : 0;
    const minhas = daHabilidade(habilidade);
    const { estado, nivel, de, ate } = acompanhar(minhas, base, agora);
    const cem = (x: number) => Math.round(sigma(x) * 100);
    return { habilidade, estado, chance: cem(nivel), de: cem(de), ate: cem(ate), provas: minhas };
  });
}
