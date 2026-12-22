import { describe, expect, test } from 'vitest';
import {
  aceitaEmpate,
  codificar,
  decodificar,
  faseDe,
  lanceDoRepertorio,
  lancesLegais,
  motorPara,
  nivelStockfish,
  palpiteInicial,
  Partida,
  posicaoDeFen,
  sortearLance,
  TAMANHO_SAIDA,
  tempoDeResposta,
} from '../src/index.ts';

const uniforme = (partida: Partida) => {
  const lances = lancesLegais(partida.posicao);
  return lances.map((uci) => ({ uci, p: 1 / lances.length }));
};

/** Gerador repetível (mulberry32). */
function semente(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('codificação do Maia', () => {
  test('repete a primeira posição quando falta histórico', () => {
    const entrada = codificar([Partida.nova().posicao]);
    expect(entrada.reduce((s, x) => s + x, 0)).toBe(32 * 8);
  });

  test('as pretas veem o tabuleiro virado', () => {
    const espelho = posicaoDeFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1');
    expect(codificar([espelho])).toEqual(codificar([Partida.nova().posicao]));
  });

  test('a saída vira lance das pretas, com promoção', () => {
    const posicao = posicaoDeFen('4k3/8/8/8/8/8/p7/4K3 b - - 0 1');
    const saida = new Float32Array(TAMANHO_SAIDA);
    saida[4096 + 3] = 20; // coluna a para a, cavalo
    expect(decodificar(posicao, saida)[0]?.uci).toBe('a2a1n');
  });
});

describe('escolha do lance', () => {
  test('50 partidas de sorteio só têm lances legais', () => {
    const acaso = semente(7);
    for (let i = 0; i < 50; i++) {
      let partida = Partida.nova();
      while (!partida.fim() && partida.lances.length < 300) {
        const estilo = { ataque: 1, trocas: i % 2, peoes: -1 };
        partida = partida.jogar(
          sortearLance(partida.posicao, uniforme(partida), { temperatura: 1, estilo, acaso }),
        );
      }
      expect(partida.lances.length).toBeGreaterThan(3);
    }
  });

  test('o estilo muda a preferência, sem criar lance que ninguém faria', () => {
    const { posicao } = Partida.deLances(['e2e4', 'd7d5']);
    const provaveis = [
      { uci: 'e4d5', p: 0.5 },
      { uci: 'b1c3', p: 0.499 },
      { uci: 'd1h5', p: 0.001 },
    ];
    const contar = (trocas: number) => {
      const acaso = semente(1);
      const estilo = { ataque: 0, trocas, peoes: 0 };
      const feitos = Array.from({ length: 500 }, () =>
        sortearLance(posicao, provaveis, { temperatura: 1, estilo, acaso }),
      );
      return feitos.filter((l) => l === 'e4d5').length;
    };
    expect(contar(1)).toBeGreaterThan(contar(-1) + 100);
    const ataque = { ataque: 5, trocas: 0, peoes: 0 };
    const acaso = semente(2);
    for (let i = 0; i < 500; i++) {
      expect(sortearLance(posicao, provaveis, { temperatura: 1, estilo: ataque, acaso })).not.toBe(
        'd1h5',
      );
    }
  });

  test('segue o repertório até a partida sair dele', () => {
    const linhas = [{ id: 'italiana', lances: ['e2e4', 'e7e5', 'g1f3'] }];
    expect(lanceDoRepertorio(['e2e4', 'e7e5'], linhas, () => 0)).toBe('g1f3');
    expect(lanceDoRepertorio(['e2e4', 'c7c5'], linhas, () => 0)).toBeNull();
    expect(lanceDoRepertorio(['e2e4', 'e7e5', 'g1f3'], linhas, () => 0)).toBeNull();
  });
});

test('Stockfish só acima de 2000, com a profundidade do nível', () => {
  expect(motorPara(2000).tipo).toBe('maia');
  expect(motorPara(2100)).toMatchObject({ tipo: 'stockfish', elo: 2289 });
  expect(nivelStockfish(1320)).toBe(0);
  expect(nivelStockfish(3190)).toBeCloseTo(18.4, 0);
});

test('cada passo de rating pede um motor mais forte, e o ajuste não sai da tabela', () => {
  let [rating, temperatura, elo] = [0, 1, 0];
  for (let r = 400; r <= 2800; r += 100) {
    const motor = motorPara(r);
    if (motor.tipo === 'maia') {
      expect(motor.rating).toBeGreaterThanOrEqual(rating);
      expect(motor.temperatura).toBeLessThanOrEqual(temperatura);
      expect(motor.rating - rating + (temperatura - motor.temperatura)).toBeGreaterThan(0);
      ({ rating, temperatura } = motor);
    } else {
      expect(motor.elo).toBeGreaterThan(elo);
      expect(motor.elo).toBeLessThanOrEqual(3190);
      elo = motor.elo;
    }
  }
  expect(motorPara(400, -300)).toEqual(motorPara(400));
  expect(motorPara(2000, 300)).toEqual(motorPara(2000));
  expect(motorPara(1000, 100)).toEqual(motorPara(1100));
});

test('pensa menos na recaptura e nunca gasta o relógio', () => {
  const base = {
    provaveis: [
      { uci: 'a', p: 0.5 },
      { uci: 'b', p: 0.5 },
    ],
    doRepertorio: false,
    acaso: () => 0.5,
  };
  const relogio = { ritmo: { base: 600_000, acrescimo: 0 }, restante: 600_000 };
  const normal = tempoDeResposta({ ...base, recaptura: false, relogio });
  expect(tempoDeResposta({ ...base, recaptura: true, relogio })).toBeLessThan(normal);
  const aperto = tempoDeResposta({
    ...base,
    recaptura: false,
    relogio: { ...relogio, restante: 800 },
  });
  expect(aperto).toBeLessThanOrEqual(100);
});

test('fase, empate e palpite inicial', () => {
  expect(faseDe(Partida.nova().posicao)).toBe('abertura');
  expect(faseDe(posicaoDeFen('4k3/8/8/8/8/8/P7/R3K3 w - - 0 40'))).toBe('final');
  expect(aceitaEmpate(10, 0.1)).toBe(false);
  expect(aceitaEmpate(60, 0.45)).toBe(true);
  expect(palpiteInicial({})).toEqual({ rating: 800, desvio: 350 });
  expect(palpiteInicial({ ratingDeFora: { onde: 'lichess', valor: 9999 } }).rating).toBe(2800);
});
