import {
  type CompletaLichess,
  type EstadoLichess,
  type Pedido,
  type Ritmo,
  type Sala,
  salaDoLichess,
} from '@xadrez/core';
import type { ApoioDaSala } from '../pessoas/controle.ts';
import { type Acesso, chamar, FalhaDoLichess, linhas } from './acesso.ts';

const pausa = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const RELIGAR = 2000;
const CONFIRMAR = 8000;
/** Tempo para as partidas que já estavam abertas chegarem, antes de procurar outra. */
const ANTES_DE_PROCURAR = 1000;

type Aviso = { type: string; game?: { gameId: string } };

/** Procura alguém. A busca vale enquanto a ligação estiver aberta: cancelar é fechar. */
export async function procurar(
  { token }: Acesso,
  { ritmo, valendo, signal }: { ritmo: Ritmo; valendo: boolean; signal: AbortSignal },
): Promise<string> {
  const fechar = new AbortController();
  const ligado = AbortSignal.any([signal, fechar.signal]);
  const antigas = new Set<string>();
  let procurando = false;
  const comecou = (async () => {
    for await (const { type, game } of linhas<Aviso>('/api/stream/event', {
      token,
      signal: ligado,
    })) {
      if (type !== 'gameStart' || !game) continue;
      if (procurando && !antigas.has(game.gameId)) return game.gameId;
      antigas.add(game.gameId);
    }
    throw new FalhaDoLichess('rede', 'A ligação com o Lichess caiu.');
  })();
  const busca = (async () => {
    await pausa(ANTES_DE_PROCURAR);
    ligado.throwIfAborted();
    procurando = true;
    const body = new URLSearchParams({
      rated: String(valendo),
      time: String(ritmo.base / 60_000),
      increment: String(ritmo.acrescimo / 1000),
    });
    // Só acaba quando alguém aceita ou quando a busca vence.
    const espera = linhas('/api/board/seek', {
      method: 'POST',
      body,
      token,
      signal: ligado,
    });
    while (!(await espera.next()).done);
    await pausa(5000);
    throw new FalhaDoLichess('recusou', 'Ninguém apareceu desta vez. Tente de novo.');
  })();
  try {
    return await Promise.race([comecou, busca]);
  } finally {
    fechar.abort();
    comecou.catch(() => undefined);
    busca.catch(() => undefined);
  }
}

type LinhaDoJogo =
  ({ type: 'gameFull' } & CompletaLichess) | ({ type: 'gameState' } & EstadoLichess);

/** Uma partida do Lichess, ligada do começo ao fim, com a cara de uma sala nossa. */
export class JogoNoLichess {
  readonly #acesso: Acesso;
  readonly #id: string;
  readonly #fechar = new AbortController();
  readonly #ouvintes = new Set<() => void>();
  #jogo: CompletaLichess | null = null;
  #sala: Sala | null = null;
  #ligado = false;
  #erro: FalhaDoLichess | null = null;
  #versao = 0;

  constructor(acesso: Acesso, id: string) {
    this.#acesso = acesso;
    this.#id = id;
    void this.#seguir();
  }
  fechar() {
    this.#fechar.abort();
  }
  get #parado() {
    return this.#fechar.signal.aborted || !!this.#sala?.fim || !!this.#erro;
  }
  #avisar() {
    [...this.#ouvintes].forEach((f) => f());
  }

  async #seguir() {
    while (!this.#parado) {
      try {
        const caminho = `/api/board/game/stream/${this.#id}`;
        const { token } = this.#acesso;
        for await (const linha of linhas<LinhaDoJogo>(caminho, {
          token,
          signal: this.#fechar.signal,
        })) {
          if (linha.type === 'gameFull') this.#jogo = linha;
          else if (linha.type !== 'gameState') continue;
          if (!this.#jogo) continue;
          if (this.#jogo.variant.key !== 'standard' || !this.#jogo.clock) {
            throw new FalhaDoLichess('recusou', 'O app só joga xadrez normal, com relógio.');
          }
          const estado = linha.type === 'gameFull' ? linha.state : linha;
          this.#sala = salaDoLichess(this.#jogo, estado, ++this.#versao, Date.now());
          this.#ligado = true;
          this.#avisar();
        }
      } catch (e) {
        if (!(e instanceof FalhaDoLichess)) {
          this.#erro = new FalhaDoLichess('recusou', 'O Lichess mandou algo que não entendi.');
        } else if (e.tipo === 'acesso' || e.tipo === 'recusou') this.#erro = e;
        else if (e.tipo === 'espere') await pausa(60_000);
      }
      this.#ligado = false;
      this.#avisar();
      if (!this.#parado) await pausa(RELIGAR);
    }
  }

  /** Espera a partida ficar de um jeito. */
  #ate(serve: (sala: Sala) => boolean, prazo: number): Promise<Sala> {
    return new Promise((ok, falha) => {
      const terminar = (como: () => void) => {
        clearTimeout(alarme);
        this.#ouvintes.delete(olhar);
        como();
      };
      const olhar = () => {
        const [sala, erro] = [this.#sala, this.#erro];
        if (sala && (serve(sala) || sala.fim)) terminar(() => ok(sala));
        else if (erro) terminar(() => falha(erro));
      };
      const alarme = setTimeout(
        () => terminar(() => falha(new FalhaDoLichess('rede', 'O Lichess demorou a responder.'))),
        prazo,
      );
      this.#ouvintes.add(olhar);
      olhar();
    });
  }
  abrir = () => this.#ate(() => true, 20_000);
  rating = (cor: 'white' | 'black') => this.#jogo?.[cor].rating ?? 0;

  async #mandar(pedido: Pedido): Promise<Sala> {
    const caminho = `/api/board/game/${this.#id}`;
    const { token } = this.#acesso;
    const pedir = (parte: string) => chamar(`${caminho}/${parte}`, { method: 'POST', token });
    const sala = await this.abrir();
    switch (pedido.tipo) {
      case 'jogar': {
        const { uci, em } = pedido;
        // A resposta pode ter se perdido: se o lance já está lá, não manda de novo.
        if (sala.lances.length <= em) await pedir(`move/${uci}`);
        const depois = await this.#ate((s) => s.lances.length > em, CONFIRMAR);
        if (!depois.fim && depois.lances[em] !== uci) {
          throw new FalhaDoLichess('recusou', 'A posição já mudou.');
        }
        return depois;
      }
      case 'desistir':
        await pedir(sala.lances.length < 2 ? 'abort' : 'resign');
        return this.#ate((s) => !!s.fim, CONFIRMAR);
      case 'empate':
        await pedir('draw/yes');
        return this.#ate((s) => !!s.empate, CONFIRMAR);
      case 'recusar':
        await pedir('draw/no');
        return this.#ate((s) => !s.empate, CONFIRMAR);
      default:
        // O fim do tempo é o site que declara.
        return sala;
    }
  }

  readonly apoio: ApoioDaSala = {
    mandar: async (_, pedido) => ({ sala: await this.#mandar(pedido), atraso: 0 }),
    ver: async () => ({ sala: await this.abrir(), atraso: 0 }),
    acompanhar: (_, aoMudar, aoLigar) => {
      let ligado: boolean | null = null;
      const olhar = () => {
        if (this.#sala) aoMudar(this.#sala);
        if (ligado !== this.#ligado) aoLigar((ligado = this.#ligado));
      };
      this.#ouvintes.add(olhar);
      olhar();
      return () => this.#ouvintes.delete(olhar);
    },
    definitiva: (e) => {
      if (!(e instanceof FalhaDoLichess)) return 'Algo falhou. Tente de novo.';
      return e.tipo === 'rede' ? null : e.message;
    },
  };
}
