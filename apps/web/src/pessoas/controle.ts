import {
  type Cor,
  ladoDe,
  Partida,
  type Pedido,
  type Relogio,
  type Sala,
  tempoNaSala,
} from '@xadrez/core';
import type { Vista } from './servidor.ts';

export type Ligacao = 'ligado' | 'religando';
export type EstadoDaSala = {
  sala: Sala;
  cor: Cor;
  /** Já com o seu lance, mesmo antes de o servidor responder. */
  partida: Partida;
  relogio: Relogio;
  ligacao: Ligacao;
  recado: string;
};

/** O que o controle usa do mundo de fora. Os testes trocam por versões previsíveis. */
export type ApoioDaSala = {
  mandar: (sala: string, pedido: Pedido) => Promise<Vista>;
  ver: (sala: string) => Promise<Vista>;
  /** Avisa quando a sala muda e quando a ligação cai ou volta. Devolve como parar. */
  acompanhar: (
    sala: string,
    aoMudar: (sala: Sala) => void,
    aoLigar: (ligado: boolean) => void,
  ) => () => void;
  /** Recusa que não adianta repetir. */
  definitiva: (erro: unknown) => string | null;
};

const ESPERA = 1500;
/** Mesmo com a ligação ao vivo, confere de tempos em tempos: um aviso pode se perder. */
const CONFERIR = 15_000;

/** Partida contra uma pessoa. O servidor manda: aqui só se mostra, se pede e se tenta de novo. */
export class ControleDaSala {
  #estado: EstadoDaSala;
  #apoio: ApoioDaSala;
  #eu: string;
  #atraso: number;
  #ouvintes = new Set<() => void>();
  /** Lance feito aqui que o servidor ainda não confirmou. */
  #enviando: { uci: string; em: number } | null = null;
  #parar: (() => void)[] = [];
  #alarme: ReturnType<typeof setTimeout> | undefined;
  #vivo = false;

  constructor(vista: Vista, eu: string, apoio: ApoioDaSala) {
    this.#apoio = apoio;
    this.#eu = eu;
    this.#atraso = vista.atraso;
    this.#estado = this.#montar(vista.sala, 'religando', '');
  }

  readonly estado = () => this.#estado;
  readonly ouvir = (avisar: () => void) => {
    this.#ouvintes.add(avisar);
    return () => this.#ouvintes.delete(avisar);
  };

  #montar(sala: Sala, ligacao: Ligacao, recado: string): EstadoDaSala {
    const cor = ladoDe(sala, this.#eu) ?? 'white';
    let partida = Partida.deLances(sala.lances);
    const { vez } = partida;
    const meu = this.#enviando;
    if (meu && meu.em === sala.lances.length && !sala.fim) partida = partida.jogar(meu.uci);
    const correndo = sala.desde !== null && !sala.fim;
    return {
      sala,
      cor,
      partida,
      ligacao,
      recado,
      relogio: {
        ritmo: sala.ritmo,
        restante: sala.restante,
        // Hora do servidor passada para a deste aparelho.
        correndo: correndo ? { cor: vez, desde: (sala.desde ?? 0) - this.#atraso } : null,
      },
    };
  }

  #mudar(mudanca: { sala?: Sala; ligacao?: Ligacao; recado?: string }) {
    const { sala, ligacao, recado } = { ...this.#estado, ...mudanca };
    this.#estado = this.#montar(sala, ligacao, recado);
    this.#ouvintes.forEach((avisar) => avisar());
  }

  #receber(sala: Sala, atraso?: number) {
    if (atraso !== undefined) this.#atraso = atraso;
    // Aviso atrasado não desfaz o que já se sabe.
    if (sala.versao < this.#estado.sala.versao) return;
    if (this.#enviando && sala.lances.length > this.#enviando.em) this.#enviando = null;
    if (sala.fim) this.#enviando = null;
    this.#mudar({ sala });
    this.#vigiarTempo();
  }

  comecar() {
    this.#vivo = true;
    const { id } = this.#estado.sala;
    this.#parar.push(
      this.#apoio.acompanhar(
        id,
        (sala) => this.#receber(sala),
        (ligado) => {
          this.#mudar({ ligacao: ligado ? 'ligado' : 'religando' });
          // O que mudou enquanto estava fora não vem por aviso.
          if (ligado) void this.conferir();
        },
      ),
    );
    const conferir = setInterval(() => void this.conferir(), CONFERIR);
    this.#parar.push(() => clearInterval(conferir));
    this.#vigiarTempo();
  }

  suspender() {
    this.#vivo = false;
    clearTimeout(this.#alarme);
    this.#parar.splice(0).forEach((parar) => parar());
  }

  async conferir() {
    if (!this.#vivo) return;
    try {
      const { sala, atraso } = await this.#apoio.ver(this.#estado.sala.id);
      this.#receber(sala, atraso);
    } catch {
      // A próxima conferência tenta de novo.
    }
  }

  jogar(uci: string): boolean {
    const { sala, partida, cor } = this.#estado;
    if (sala.fim || this.#enviando || partida.vez !== cor) return false;
    let feito: string;
    try {
      feito = partida.jogar(uci).lances.at(-1)?.uci ?? uci;
    } catch {
      return false;
    }
    this.#enviando = { uci: feito, em: sala.lances.length };
    this.#mudar({ recado: '' });
    void this.#enviarLance();
    return true;
  }

  /** Insiste enquanto for falta de rede. O pedido diz em que lance foi feito: repetir é seguro. */
  async #enviarLance() {
    while (this.#enviando) {
      const meu = this.#enviando;
      try {
        const { sala, atraso } = await this.#apoio.mandar(this.#estado.sala.id, {
          tipo: 'jogar',
          ...meu,
        });
        if (this.#enviando === meu) this.#enviando = null;
        this.#mudar({ recado: '' });
        return this.#receber(sala, atraso);
      } catch (erro) {
        const motivo = this.#apoio.definitiva(erro);
        if (motivo) {
          if (this.#enviando === meu) this.#enviando = null;
          this.#mudar({ recado: motivo });
          return void this.conferir();
        }
        this.#mudar({ recado: 'Sem ligação. O lance vai assim que ela voltar.' });
        await new Promise((r) => setTimeout(r, ESPERA));
        if (!this.#vivo) return;
      }
    }
    this.#mudar({ recado: '' });
  }

  async pedir(pedido: Exclude<Pedido, { tipo: 'jogar' | 'entrar' }>) {
    try {
      const { sala, atraso } = await this.#apoio.mandar(this.#estado.sala.id, pedido);
      this.#mudar({ recado: '' });
      this.#receber(sala, atraso);
    } catch (erro) {
      const motivo = this.#apoio.definitiva(erro);
      this.#mudar({ recado: motivo ?? 'Sem ligação. Tente de novo.' });
    }
  }

  /** Quando um relógio zera na tela, pede ao servidor que confira. */
  #vigiarTempo() {
    clearTimeout(this.#alarme);
    const { sala } = this.#estado;
    if (!this.#vivo || sala.desde === null || sala.fim) return;
    const vez: Cor = sala.lances.length % 2 ? 'black' : 'white';
    const falta = tempoNaSala(sala, vez, Date.now() + this.#atraso);
    this.#alarme = setTimeout(
      () => void this.pedir({ tipo: 'tempo' }).then(() => this.#vigiarTempo()),
      falta > 0 ? falta + 250 : ESPERA,
    );
  }
}
