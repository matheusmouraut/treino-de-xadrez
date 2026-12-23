import { personagemPorId } from '@xadrez/content';
import {
  aceitaEmpate,
  type Cor,
  criarRelogio,
  type Fim,
  fimPorDesistencia,
  fimPorTempo,
  iniciar,
  motorPara,
  parar,
  Partida,
  passarVez,
  type Relogio,
  restante,
  type Ritmo,
  semTempo,
  tempoDeResposta,
} from '@xadrez/core';
import { decidirLance, type Motores } from '@xadrez/motores';
import { type Modo, partidaDe, type Registro } from '../dados/banco.ts';

export type Situacao = 'preparando' | 'sua-vez' | 'pensando' | 'falha' | 'fim';
export type Recado = 'empate-recusado' | null;

export type EstadoDoJogo = {
  situacao: Situacao;
  partida: Partida;
  relogio: Relogio | null;
  fim: Fim | null;
  recado: Recado;
};

/** O que o controle usa do mundo de fora. Os testes trocam por versões previsíveis. */
export type Apoio = {
  motores: Motores;
  salvar: (registro: Registro) => Promise<unknown>;
  terminar: (registro: Registro, fim: Fim) => Promise<unknown>;
  apagar: (id: string) => Promise<unknown>;
  acaso?: () => number;
  /** O bot responde logo: na simultânea, quem espera é ele. */
  semEspera?: boolean;
};

export function novoRegistro(escolha: {
  personagem: string;
  rating: number;
  cor: Cor;
  ritmo: Ritmo | null;
  modo: Modo;
  inicial?: string;
}): Registro {
  const agora = Date.now();
  return {
    ...escolha,
    id: crypto.randomUUID(),
    lances: [],
    relogios: [],
    gastos: [],
    restante: null,
    voltados: 0,
    inicio: agora,
    atualizada: agora,
    fim: null,
  };
}

const outra = (cor: Cor): Cor => (cor === 'white' ? 'black' : 'white');

/** Conduz uma partida contra um bot: vez, relógio, lance do bot, gravação e fim. */
export class ControleDaPartida {
  #estado: EstadoDoJogo;
  #registro: Registro;
  #ouvintes = new Set<() => void>();
  #apoio: Apoio;
  #acaso: () => number;
  /** Muda a cada volta de lance ou fim, para descartar respostas atrasadas do bot. */
  #rodada = 0;
  #inicioDoLance = 0;
  #esperadoDoBot = 0.5;
  #alarme: ReturnType<typeof setTimeout> | undefined;

  constructor(registro: Registro, apoio: Apoio) {
    this.#registro = registro;
    this.#apoio = apoio;
    this.#acaso = apoio.acaso ?? Math.random;
    const relogio = registro.ritmo && criarRelogio(registro.ritmo);
    if (relogio && registro.restante) relogio.restante = { ...registro.restante };
    this.#estado = {
      situacao: registro.fim ? 'fim' : 'preparando',
      partida: partidaDe(registro),
      relogio,
      fim: registro.fim,
      recado: null,
    };
  }

  get registro(): Registro {
    return this.#registro;
  }

  readonly estado = (): EstadoDoJogo => this.#estado;

  readonly ouvir = (avisar: () => void): (() => void) => {
    this.#ouvintes.add(avisar);
    return () => this.#ouvintes.delete(avisar);
  };

  #mudar(mudancas: Partial<EstadoDoJogo>) {
    this.#estado = { ...this.#estado, ...mudancas };
    this.#ouvintes.forEach((avisar) => avisar());
  }

  /** Carrega o motor e só então liga o relógio. Também serve para tentar de novo. */
  async comecar(): Promise<void> {
    if (this.#estado.fim) return;
    const rodada = ++this.#rodada;
    this.#mudar({ situacao: 'preparando' });
    try {
      const { maia, stockfish } = this.#apoio.motores;
      await (motorPara(this.#registro.rating).tipo === 'maia' ? maia() : stockfish());
    } catch {
      if (rodada === this.#rodada) this.#mudar({ situacao: 'falha' });
      return;
    }
    if (rodada !== this.#rodada) return;
    const { relogio, partida } = this.#estado;
    const agora = Date.now();
    this.#inicioDoLance = agora;
    if (relogio) this.#mudar({ relogio: iniciar(relogio, partida.vez, agora) });
    this.#vigiarTempo();
    this.#passarAVez();
  }

  jogar(uci: string): boolean {
    if (this.#estado.situacao !== 'sua-vez') return false;
    try {
      this.#registrarLance(uci);
    } catch {
      return false;
    }
    if (!this.#estado.fim) this.#passarAVez();
    return true;
  }

  /** Volta até a sua última decisão. Só no modo livre. */
  voltar(): void {
    const { partida, fim } = this.#estado;
    const { cor, modo } = this.#registro;
    if (modo === 'seria' || fim) return;
    const quantos = partida.vez === cor ? 2 : 1;
    if (partida.lances.length < quantos) return;
    this.#rodada++;
    const ficam = partida.lances.length - quantos;
    const nova = partida.voltar(quantos);
    const agora = Date.now();
    const { relogio } = this.#estado;
    this.#registro = {
      ...this.#registro,
      lances: this.#registro.lances.slice(0, ficam),
      relogios: this.#registro.relogios.slice(0, ficam),
      gastos: this.#registro.gastos.slice(0, ficam),
      voltados: this.#registro.voltados + 1,
    };
    this.#inicioDoLance = agora;
    this.#mudar({
      partida: nova,
      relogio: relogio && iniciar(parar(relogio, agora), nova.vez, agora),
      recado: null,
    });
    this.#salvar();
    this.#vigiarTempo();
    this.#passarAVez();
  }

  get podeVoltar(): boolean {
    const { partida, fim } = this.#estado;
    const minimo = partida.vez === this.#registro.cor ? 2 : 1;
    return this.#registro.modo !== 'seria' && !fim && partida.lances.length >= minimo;
  }

  /** Antes de os dois jogarem, sair não conta como derrota: a partida some. */
  get podeCancelar(): boolean {
    return !this.#estado.fim && this.#estado.partida.lances.length < 2;
  }

  async cancelar(): Promise<void> {
    this.#encerrarRelogio();
    await this.#apoio.apagar(this.#registro.id);
  }

  /** Guarda o que o professor fez, para a revisão. */
  anotar(mudanca: Pick<Registro, 'dicas' | 'planos'>): void {
    this.#registro = { ...this.#registro, ...mudanca };
    if (!this.#estado.fim) this.#salvar();
  }

  desistir(): void {
    if (!this.#estado.fim) this.#terminar(fimPorDesistencia(this.#registro.cor));
  }

  oferecerEmpate(): void {
    if (this.#estado.situacao !== 'sua-vez') return;
    if (aceitaEmpate(this.#estado.partida.lances.length, this.#esperadoDoBot)) {
      this.#terminar({ resultado: '1/2-1/2', motivo: 'acordo' });
    } else this.#mudar({ recado: 'empate-recusado' });
  }

  /** Sai da tela sem terminar: grava o tempo que resta e para tudo. */
  suspender(): void {
    if (this.#estado.fim) return;
    const { relogio } = this.#estado;
    this.#encerrarRelogio();
    if (relogio) this.#mudar({ relogio: parar(relogio, Date.now()) });
    if (this.#registro.lances.length) this.#salvar();
  }

  #encerrarRelogio() {
    this.#rodada++;
    clearTimeout(this.#alarme);
  }

  #passarAVez() {
    const minha = this.#estado.partida.vez === this.#registro.cor;
    this.#mudar({ situacao: minha ? 'sua-vez' : 'pensando' });
    if (!minha) void this.#jogarPeloBot();
  }

  async #jogarPeloBot(): Promise<void> {
    const rodada = this.#rodada;
    const { partida } = this.#estado;
    const { personagem, rating } = this.#registro;
    const comeco = Date.now();
    try {
      const decisao = await decidirLance({
        partida,
        rating,
        personagem: personagemPorId(personagem) ?? null,
        motores: this.#apoio.motores,
        acaso: this.#acaso,
      });
      if (rodada !== this.#rodada) return;
      const { relogio } = this.#estado;
      const ultimo = partida.lances.at(-1);
      const espera = tempoDeResposta({
        provaveis: decisao.provaveis,
        recaptura: !!ultimo?.captura && ultimo.uci.slice(2, 4) === decisao.uci.slice(2, 4),
        doRepertorio: decisao.doRepertorio,
        relogio: relogio && {
          ritmo: relogio.ritmo,
          restante: restante(relogio, partida.vez, Date.now()),
        },
        acaso: this.#acaso,
      });
      await new Promise((r) =>
        setTimeout(r, Math.max(0, (this.#apoio.semEspera ? 400 : espera) - (Date.now() - comeco))),
      );
      if (rodada !== this.#rodada) return;
      this.#esperadoDoBot = decisao.esperado;
      this.#registrarLance(decisao.uci);
      if (!this.#estado.fim) this.#passarAVez();
    } catch {
      if (rodada !== this.#rodada) return;
      // O tempo do bot não corre por falha do app.
      this.#encerrarRelogio();
      const { relogio } = this.#estado;
      this.#mudar({ situacao: 'falha', relogio: relogio && parar(relogio, Date.now()) });
    }
  }

  #registrarLance(uci: string) {
    const agora = Date.now();
    const { partida, relogio } = this.#estado;
    const estourou = relogio && semTempo(relogio, agora);
    if (estourou) return this.#terminar(fimPorTempo(partida, estourou));
    const quem = partida.vez;
    const nova = partida.jogar(uci);
    const proximo = relogio && passarVez(relogio, agora);
    const feito = nova.lances.at(-1);
    this.#registro = {
      ...this.#registro,
      lances: [...this.#registro.lances, feito?.uci ?? uci],
      gastos: [...this.#registro.gastos, agora - this.#inicioDoLance],
      relogios: proximo
        ? [...this.#registro.relogios, proximo.restante[quem]]
        : this.#registro.relogios,
    };
    this.#inicioDoLance = agora;
    this.#mudar({ partida: nova, relogio: proximo, recado: null });
    const fim = nova.fim();
    if (fim) return this.#terminar(fim);
    this.#salvar();
    this.#vigiarTempo();
  }

  #vigiarTempo() {
    clearTimeout(this.#alarme);
    const { relogio } = this.#estado;
    if (!relogio?.correndo) return;
    const { cor } = relogio.correndo;
    this.#alarme = setTimeout(
      () => {
        const atual = this.#estado.relogio;
        const estourou = atual && semTempo(atual, Date.now());
        if (estourou) this.#terminar(fimPorTempo(this.#estado.partida, estourou));
        else this.#vigiarTempo();
      },
      restante(relogio, cor, Date.now()) + 20,
    );
  }

  #comTempo(): Registro {
    const { relogio } = this.#estado;
    const agora = Date.now();
    return {
      ...this.#registro,
      atualizada: agora,
      restante: relogio && {
        white: restante(relogio, 'white', agora),
        black: restante(relogio, 'black', agora),
      },
    };
  }

  #salvar() {
    this.#registro = this.#comTempo();
    void this.#apoio.salvar(this.#registro);
  }

  #terminar(fim: Fim) {
    if (this.#estado.fim) return;
    this.#encerrarRelogio();
    const registro = this.#comTempo();
    this.#registro = { ...registro, fim };
    const { relogio } = this.#estado;
    this.#mudar({
      fim,
      situacao: 'fim',
      relogio: relogio && parar(relogio, Date.now()),
      recado: null,
    });
    void this.#apoio.terminar(registro, fim);
  }
}

export { outra as outraCor };
