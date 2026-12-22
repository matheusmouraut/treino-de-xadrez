import type { Avaliacao, LinhaDoMotor } from '@xadrez/core';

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

  const esperar = <T>(ler: (linha: string) => T | undefined): Promise<T> =>
    new Promise((resolver, rejeitar) => {
      const relogio = setTimeout(
        () => rejeitar(new Error('O Stockfish não respondeu a tempo')),
        LIMITE_MS,
      );
      ouvir = (linha) => {
        const lido = ler(linha);
        if (lido === undefined) return;
        clearTimeout(relogio);
        resolver(lido);
      };
    });

  const pedir = <T>(linhas: string[], ler: (linha: string) => T | undefined) => {
    const resposta = esperar(ler);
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
  const posicao = (fen: string, lances: readonly string[]) =>
    `position fen ${fen}${lances.length ? ` moves ${lances.join(' ')}` : ''}`;
  return {
    escolher({ fenInicial, lances, elo, profundidade }) {
      let esperado = 0.5;
      const tarefa = () =>
        pedir(
          [
            'setoption name MultiPV value 1',
            'setoption name UCI_LimitStrength value true',
            `setoption name UCI_Elo value ${elo}`,
            posicao(fenInicial, lances),
            `go depth ${profundidade} movetime ${TETO_DE_BUSCA_MS}`,
          ],
          (linha): Resposta | undefined => {
            const nota = / score (cp|mate) (-?\d+)/.exec(linha);
            if (nota) {
              const valor = Number(nota[2]);
              esperado = nota[1] === 'mate' ? (valor > 0 ? 1 : 0) : chance(valor);
            }
            const lance = /^bestmove (\S+)/.exec(linha)?.[1];
            return lance ? { lance, esperado } : undefined;
          },
        );
      return naFila(tarefa);
    },
    analisar({ fenInicial, lances, linhas, tetoMs, profundidade = 18, nos, soEstes }) {
      const achadas: LinhaDoMotor[] = [];
      return naFila(() =>
        pedir(
          [
            'setoption name UCI_LimitStrength value false',
            `setoption name MultiPV value ${linhas}`,
            posicao(fenInicial, lances),
            `go depth ${profundidade} movetime ${tetoMs}${nos ? ` nodes ${nos}` : ''}${soEstes ? ` searchmoves ${soEstes.join(' ')}` : ''}`,
          ],
          (linha): Avaliacao | undefined => {
            const lida = / multipv (\d+) score (cp|mate) (-?\d+)(?! \w+bound) .* pv (.+)$/.exec(
              linha,
            );
            if (lida) {
              const [, qual, tipo, valor, variante] = lida;
              const nota = tipo === 'mate' ? { mate: Number(valor) } : { cp: Number(valor) };
              achadas[Number(qual) - 1] = { nota, lances: (variante as string).split(' ') };
            }
            return linha.startsWith('bestmove') ? achadas.filter(Boolean) : undefined;
          },
        ),
      );
    },
  };
}
