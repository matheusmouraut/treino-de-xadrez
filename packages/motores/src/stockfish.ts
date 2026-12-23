import {
  type Avaliacao,
  lancesDe960,
  lancesEm960,
  type LinhaDoMotor,
  Partida,
  pedeChess960,
} from '@xadrez/core';

/** Conversa com o Stockfish pelo protocolo UCI. Não depende de como o motor é executado. */
export type Canal = {
  enviar: (linha: string) => void;
  /** Registra quem recebe cada linha do motor. */
  aoReceber: (receber: (linha: string) => void) => void;
};

export type Resposta = {
  lance: string;
  /** Pontos esperados por quem jogou, de 0 a 1, pela última avaliação. */
  esperado: number;
};

export type Stockfish = {
  escolher: (pedido: {
    fenInicial: string;
    lances: readonly string[];
    elo: number;
    profundidade: number;
  }) => Promise<Resposta>;
  /** Avalia com força total. Devolve até `linhas` variantes, da melhor para a pior. */
  analisar: (pedido: {
    fenInicial: string;
    lances: readonly string[];
    linhas: number;
    tetoMs: number;
    profundidade?: number;
    /** Para ao calcular tantas posições: o resultado não depende da velocidade do aparelho. */
    nos?: number;
    /** Só considera estes lances. */
    soEstes?: readonly string[];
    /** Interrompe a busca. A resposta vem na hora, com o que já foi achado. */
    sinal?: AbortSignal;
    /** Recebe as linhas a cada profundidade completa, sem esperar o fim da busca. */
    aoAchar?: (linhas: Avaliacao, profundidade: number) => void;
  }) => Promise<Avaliacao>;
};

const LIMITE_MS = 20_000;
/**
 * Teto de busca por lance. Nos níveis altos, algumas posições levam vários segundos até a
 * profundidade pedida, e muito mais em um celular. Ao parar, o motor joga o melhor que achou.
 */
const TETO_DE_BUSCA_MS = 1500;

/** Chance de vitória pela fórmula pública do Lichess (https://lichess.org/page/accuracy). */
const chance = (centesimos: number) => 1 / (1 + Math.exp(-0.00368208 * centesimos));

export async function conectarStockfish(canal: Canal): Promise<Stockfish> {
  let ouvir: (linha: string) => void = () => {};
  canal.aoReceber((linha) => ouvir(linha));

  const esperar = <T>(ler: (linha: string) => T | undefined, buscaMs = 0): Promise<T> =>
    new Promise((resolver, rejeitar) => {
      const relogio = setTimeout(
        () => rejeitar(new Error('O Stockfish não respondeu a tempo')),
        LIMITE_MS + buscaMs,
      );
      ouvir = (linha) => {
        const lido = ler(linha);
        if (lido === undefined) return;
        clearTimeout(relogio);
        resolver(lido);
      };
    });

  const pedir = <T>(linhas: string[], ler: (linha: string) => T | undefined, buscaMs = 0) => {
    const resposta = esperar(ler, buscaMs);
    linhas.forEach(canal.enviar);
    return resposta;
  };

  await pedir(['uci'], (l) => (l.startsWith('uciok') ? true : undefined));
  await pedir(['isready'], (l) => (l.startsWith('readyok') ? true : undefined));

  let fila: Promise<unknown> = Promise.resolve();
  // O motor atende um pedido por vez.
  const naFila = <T>(tarefa: () => Promise<T>): Promise<T> => {
    const resposta = fila.then(tarefa, tarefa);
    fila = resposta.catch(() => {});
    return resposta;
  };
  /** Monta a posição. No Chess960 o motor escreve o roque de outro jeito: traduz ida e volta. */
  const abrir = (fen: string, lances: readonly string[]) => {
    const e960 = pedeChess960(fen);
    const ate = e960 ? Partida.deLances(lances, fen) : null;
    const meus = e960 ? lancesEm960(Partida.nova(fen), lances) : lances;
    return {
      linhas: [
        `setoption name UCI_Chess960 value ${e960}`,
        `position fen ${fen}${meus.length ? ` moves ${meus.join(' ')}` : ''}`,
      ],
      ida: (ucis: readonly string[]) =>
        ate ? ucis.flatMap((uci) => lancesEm960(ate, [uci])) : ucis,
      volta: (ucis: string[]) => (ate ? lancesDe960(ate, ucis) : ucis),
    };
  };
  return {
    escolher({ fenInicial, lances, elo, profundidade }) {
      let esperado = 0.5;
      const { linhas, volta } = abrir(fenInicial, lances);
      const tarefa = () =>
        pedir(
          [
            'setoption name MultiPV value 1',
            'setoption name UCI_LimitStrength value true',
            `setoption name UCI_Elo value ${elo}`,
            ...linhas,
            `go depth ${profundidade} movetime ${TETO_DE_BUSCA_MS}`,
          ],
          (linha): Resposta | undefined => {
            const nota = / score (cp|mate) (-?\d+)/.exec(linha);
            if (nota) {
              const valor = Number(nota[2]);
              esperado = nota[1] === 'mate' ? (valor > 0 ? 1 : 0) : chance(valor);
            }
            const lance = /^bestmove (\S+)/.exec(linha)?.[1];
            return lance ? { lance: volta([lance])[0] ?? lance, esperado } : undefined;
          },
        );
      return naFila(tarefa);
    },
    analisar(pedido) {
      const { fenInicial, lances, linhas, tetoMs, profundidade = 18, nos, soEstes } = pedido;
      const { sinal, aoAchar } = pedido;
      const { linhas: montar, ida, volta } = abrir(fenInicial, lances);
      const achadas: LinhaDoMotor[] = [];
      let completa = 0;
      const parar = () => canal.enviar('stop');
      return naFila(async () => {
        // Desistiram enquanto o pedido esperava a vez.
        if (sinal?.aborted) return [];
        sinal?.addEventListener('abort', parar, { once: true });
        return pedir(
          [
            'setoption name UCI_LimitStrength value false',
            `setoption name MultiPV value ${linhas}`,
            ...montar,
            `go depth ${profundidade} movetime ${tetoMs}${nos ? ` nodes ${nos}` : ''}${soEstes ? ` searchmoves ${ida(soEstes).join(' ')}` : ''}`,
          ],
          (linha): Avaliacao | undefined => {
            const lida = / multipv (\d+) score (cp|mate) (-?\d+)(?! \w+bound) .* pv (.+)$/.exec(
              linha,
            );
            if (lida) {
              // O motor manda as linhas de uma profundidade em ordem. A primeira da seguinte
              // avisa que a anterior está inteira.
              const funda = Number(/ depth (\d+)/.exec(linha)?.[1]);
              if (lida[1] === '1' && funda > completa) {
                if (completa) aoAchar?.(achadas.filter(Boolean), completa);
                completa = funda;
              }
              const [, qual, tipo, valor, variante] = lida;
              const nota = tipo === 'mate' ? { mate: Number(valor) } : { cp: Number(valor) };
              achadas[Number(qual) - 1] = { nota, lances: volta((variante as string).split(' ')) };
            }
            if (!linha.startsWith('bestmove')) return undefined;
            const finais = achadas.filter(Boolean);
            if (completa && !sinal?.aborted) aoAchar?.(finais, completa);
            return finais;
          },
          tetoMs,
        ).finally(() => sinal?.removeEventListener('abort', parar));
      });
    },
  };
}
