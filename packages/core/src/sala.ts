import type { Color } from 'chessops/types';
import { opposite } from 'chessops/util';
import { type Fim, fimPorDesistencia, fimPorTempo, Partida } from './partida.ts';
import type { Ritmo } from './relogio.ts';

/**
 * Partida entre duas pessoas, como o servidor a guarda. Tudo aqui é decidido no servidor: o
 * navegador só pede. A mesma função roda nos testes.
 */
export type Sala = {
  id: string;
  ritmo: Ritmo;
  /** Quem está em cada lado. Nulo enquanto falta alguém. */
  jogadores: Record<Color, string | null>;
  nomes: Record<Color, string | null>;
  lances: string[];
  /** Tempo de cada lado no último lance, em ms. */
  restante: Record<Color, number>;
  /** Hora do servidor em que a vez começou. Nulo com o relógio parado. */
  desde: number | null;
  /** Quem ofereceu empate e espera resposta. */
  empate: Color | null;
  /** Lados que pediram revanche, e a sala nova quando os dois pediram. */
  revanche: Color[];
  proxima: string | null;
  fim: Fim | null;
  /** Sobe a cada mudança. Impede que duas respostas simultâneas se atropelem. */
  versao: number;
};

export type Pedido =
  | { tipo: 'entrar'; nome: string }
  /** `em` é quantos lances o navegador via. Um pedido repetido depois de cair não joga duas vezes. */
  | { tipo: 'jogar'; uci: string; em: number }
  | { tipo: 'empate' }
  | { tipo: 'recusar' }
  | { tipo: 'desistir' }
  /** O navegador viu o tempo acabar. Quem confere é o servidor. */
  | { tipo: 'tempo' }
  | { tipo: 'revanche' };

export class PedidoRecusado extends Error {
  override name = 'PedidoRecusado';
}
const recusar = (motivo: string): never => {
  throw new PedidoRecusado(motivo);
};

export const RITMOS_ENTRE_PESSOAS = { minimo: 60_000, maximo: 3_600_000, acrescimo: 60_000 };
const TAMANHO_DO_NOME = 24;

export function limparNome(nome: string): string {
  const limpo = nome
    .normalize('NFC')
    .replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  return [...limpo].slice(0, TAMANHO_DO_NOME).join('') || 'Sem nome';
}

export function criarSala(pedido: {
  id: string;
  ritmo: Ritmo;
  cor: Color;
  quem: string;
  nome: string;
}): Sala {
  const { id, ritmo, cor, quem, nome } = pedido;
  const { minimo, maximo, acrescimo } = RITMOS_ENTRE_PESSOAS;
  const inteiros = Number.isInteger(ritmo.base) && Number.isInteger(ritmo.acrescimo);
  if (!inteiros || ritmo.base < minimo || ritmo.base > maximo) recusar('Ritmo fora do limite.');
  if (ritmo.acrescimo < 0 || ritmo.acrescimo > acrescimo) recusar('Ritmo fora do limite.');
  const vazio = { white: null, black: null };
  return {
    id,
    ritmo: { base: ritmo.base, acrescimo: ritmo.acrescimo },
    jogadores: { ...vazio, [cor]: quem },
    nomes: { ...vazio, [cor]: limparNome(nome) },
    lances: [],
    restante: { white: ritmo.base, black: ritmo.base },
    desde: null,
    empate: null,
    revanche: [],
    proxima: null,
    fim: null,
    versao: 0,
  };
}

export const ladoDe = ({ jogadores }: Pick<Sala, 'jogadores'>, quem: string): Color | null =>
  jogadores.white === quem ? 'white' : jogadores.black === quem ? 'black' : null;

export const completa = ({ jogadores }: Pick<Sala, 'jogadores'>) =>
  !!jogadores.white && !!jogadores.black;

const vezDe = (lances: readonly string[]): Color => (lances.length % 2 ? 'black' : 'white');

/** Tempo que resta a um lado agora. O relógio só anda para quem tem a vez. */
export function tempoNaSala(sala: Sala, cor: Color, agora: number): number {
  const gasto = sala.desde !== null && vezDe(sala.lances) === cor ? agora - sala.desde : 0;
  return Math.max(0, sala.restante[cor] - Math.max(0, gasto));
}

function encerrar(sala: Sala, fim: Fim, agora: number): Sala {
  const restante = {
    white: tempoNaSala(sala, 'white', agora),
    black: tempoNaSala(sala, 'black', agora),
  };
  return { ...sala, fim, restante, desde: null, empate: null };
}

/** Aplica o pedido de `quem` e devolve a sala nova, ou a mesma quando nada muda. */
export function atender(sala: Sala, quem: string, pedido: Pedido, agora: number): Sala {
  const nova = decidir(sala, quem, pedido, agora);
  return nova === sala ? sala : { ...nova, versao: sala.versao + 1 };
}

function decidir(sala: Sala, quem: string, pedido: Pedido, agora: number): Sala {
  const cor = ladoDe(sala, quem);
  if (pedido.tipo === 'entrar') {
    if (cor) return sala;
    const livre = !sala.jogadores.white ? 'white' : !sala.jogadores.black ? 'black' : null;
    if (!livre || sala.fim) return recusar('Esta partida já tem duas pessoas.');
    return {
      ...sala,
      jogadores: { ...sala.jogadores, [livre]: quem },
      nomes: { ...sala.nomes, [livre]: limparNome(pedido.nome) },
    };
  }
  if (!cor) return recusar('Você não está nesta partida.');
  if (pedido.tipo === 'revanche') {
    if (!sala.fim || !completa(sala)) return recusar('A partida ainda não acabou.');
    return sala.revanche.includes(cor) ? sala : { ...sala, revanche: [...sala.revanche, cor] };
  }
  if (sala.fim) return sala;
  if (!completa(sala)) {
    // Quem criou pode desistir de esperar: a sala fecha sem resultado para ninguém.
    if (pedido.tipo === 'desistir') {
      return { ...sala, fim: { resultado: '1/2-1/2', motivo: 'não informado' } };
    }
    return recusar('Falta a outra pessoa entrar.');
  }

  const partida = Partida.deLances(sala.lances);
  const vez = partida.vez;
  // O tempo manda antes de qualquer pedido: lance que chega depois do fim não vale.
  if (sala.desde !== null && tempoNaSala(sala, vez, agora) <= 0) {
    return encerrar(sala, fimPorTempo(partida, vez), agora);
  }
  switch (pedido.tipo) {
    case 'tempo':
      return sala;
    case 'desistir':
      return encerrar(sala, fimPorDesistencia(cor), agora);
    case 'recusar':
      return sala.empate === opposite(cor) ? { ...sala, empate: null } : sala;
    case 'empate':
      if (sala.empate === opposite(cor)) {
        return encerrar(sala, { resultado: '1/2-1/2', motivo: 'acordo' }, agora);
      }
      if (sala.lances.length < 2) return recusar('Joguem um lance cada antes de oferecer empate.');
      return sala.empate === cor ? sala : { ...sala, empate: cor };
    case 'jogar': {
      if (pedido.em !== sala.lances.length) {
        // A resposta se perdeu, mas o lance já valeu.
        if (sala.lances[pedido.em] === pedido.uci) return sala;
        return recusar('A posição já mudou.');
      }
      if (vez !== cor) return recusar('Não é a sua vez.');
      let depois: Partida;
      try {
        depois = partida.jogar(pedido.uci);
      } catch {
        return recusar('Lance impossível nesta posição.');
      }
      const feito = depois.lances.at(-1)?.uci ?? pedido.uci;
      const lances = [...sala.lances, feito];
      // O relógio só começa depois de um lance de cada lado.
      const correndo = sala.desde !== null;
      const restante = {
        ...sala.restante,
        [cor]: tempoNaSala(sala, cor, agora) + (correndo ? sala.ritmo.acrescimo : 0),
      };
      const seguinte: Sala = {
        ...sala,
        lances,
        restante,
        desde: lances.length >= 2 ? agora : null,
        // Jogar responde "não" à oferta do rival. A sua continua de pé.
        empate: sala.empate === cor ? cor : null,
      };
      const fim = depois.fim();
      return fim ? { ...seguinte, fim, desde: null, empate: null } : seguinte;
    }
  }
}

/** A revanche troca os lados e guarda o ritmo. */
export function criarRevanche(sala: Sala, id: string): Sala | null {
  if (!sala.fim || sala.revanche.length < 2 || sala.proxima) return null;
  const { jogadores, nomes, ritmo } = sala;
  return {
    id,
    ritmo,
    jogadores: { white: jogadores.black, black: jogadores.white },
    nomes: { white: nomes.black, black: nomes.white },
    lances: [],
    restante: { white: ritmo.base, black: ritmo.base },
    desde: null,
    empate: null,
    revanche: [],
    proxima: null,
    fim: null,
    versao: 0,
  };
}
