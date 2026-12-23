import { describe, expect, test } from 'vitest';
import {
  atender,
  criarRevanche,
  criarSala,
  limparNome,
  type Pedido,
  PedidoRecusado,
  type Sala,
  tempoNaSala,
} from '../src/index.ts';

const RITMO = { base: 60_000, acrescimo: 2_000 };
const nova = () => criarSala({ id: 's', ritmo: RITMO, cor: 'white', quem: 'ana', nome: 'Ana' });
const cheia = () => atender(nova(), 'rui', { tipo: 'entrar', nome: 'Rui' }, 0);
const jogar = (sala: Sala, lances: [string, number][]) =>
  lances.reduce(
    (s, [uci, quando]) =>
      atender(
        s,
        s.lances.length % 2 ? 'rui' : 'ana',
        { tipo: 'jogar', uci, em: s.lances.length },
        quando,
      ),
    sala,
  );
const erro = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    if (e instanceof PedidoRecusado) return e.message;
    throw e;
  }
  return null;
};

describe('entrada', () => {
  test('a segunda pessoa ocupa o lado livre, e a terceira não entra', () => {
    const sala = cheia();
    expect(sala).toMatchObject({
      jogadores: { white: 'ana', black: 'rui' },
      nomes: { black: 'Rui' },
      versao: 1,
    });
    expect(atender(sala, 'rui', { tipo: 'entrar', nome: 'X' }, 0)).toBe(sala);
    expect(erro(() => atender(sala, 'eva', { tipo: 'entrar', nome: 'Eva' }, 0))).toMatch(/já tem/);
  });

  test('quem está de fora não faz nada', () => {
    const pedidos: Pedido[] = [
      { tipo: 'jogar', uci: 'e2e4', em: 0 },
      { tipo: 'desistir' },
      { tipo: 'empate' },
      { tipo: 'tempo' },
      { tipo: 'revanche' },
    ];
    for (const p of pedidos) {
      expect(erro(() => atender(cheia(), 'eva', p, 0))).toMatch(/não está/);
    }
  });

  test('sozinho não se joga, mas dá para fechar a sala', () => {
    expect(erro(() => atender(nova(), 'ana', { tipo: 'jogar', uci: 'e2e4', em: 0 }, 0))).toMatch(
      /Falta/,
    );
    expect(atender(nova(), 'ana', { tipo: 'desistir' }, 0).fim?.motivo).toBe('não informado');
  });

  test('ritmo e nome passam por limite', () => {
    const com = (base: number, acrescimo: number) => () =>
      criarSala({ id: 's', ritmo: { base, acrescimo }, cor: 'white', quem: 'a', nome: 'a' });
    for (const [b, a] of [
      [0, 0],
      [59_999, 0],
      [60_000.5, 0],
      [60_000, -1],
      [Number.NaN, 0],
      [99_999_999, 0],
    ] as const) {
      expect(erro(com(b, a))).toMatch(/Ritmo/);
    }
    expect(limparNome('  Ana\u202e \n Lu  ')).toBe('Ana Lu');
    expect(limparNome('')).toBe('Sem nome');
    expect(limparNome('x'.repeat(90))).toHaveLength(24);
  });
});

describe('lances', () => {
  test('recusa lance ilegal e fora da vez', () => {
    expect(erro(() => atender(cheia(), 'ana', { tipo: 'jogar', uci: 'e2e5', em: 0 }, 0))).toMatch(
      /impossível/,
    );
    expect(erro(() => atender(cheia(), 'ana', { tipo: 'jogar', uci: 'lixo', em: 0 }, 0))).toMatch(
      /impossível/,
    );
    expect(erro(() => atender(cheia(), 'rui', { tipo: 'jogar', uci: 'e7e5', em: 0 }, 0))).toMatch(
      /vez/,
    );
  });

  test('pedido repetido depois de cair não joga de novo nem dá erro', () => {
    const sala = jogar(cheia(), [['e2e4', 0]]);
    expect(atender(sala, 'ana', { tipo: 'jogar', uci: 'e2e4', em: 0 }, 5)).toBe(sala);
    expect(erro(() => atender(sala, 'ana', { tipo: 'jogar', uci: 'd2d4', em: 0 }, 5))).toMatch(
      /já mudou/,
    );
  });

  test('mate termina a partida e para o relógio', () => {
    const fim = jogar(cheia(), [
      ['f2f3', 0],
      ['e7e5', 0],
      ['g2g4', 1000],
      ['d8h4', 2000],
    ]);
    expect(fim).toMatchObject({ fim: { resultado: '0-1', motivo: 'mate' }, desde: null });
    expect(atender(fim, 'ana', { tipo: 'jogar', uci: 'a2a3', em: 4 }, 3000)).toBe(fim);
  });
});

describe('relógio', () => {
  const comeco = () =>
    jogar(cheia(), [
      ['e2e4', 90_000],
      ['e7e5', 200_000],
    ]);

  test('só corre depois de um lance de cada lado, e soma o acréscimo', () => {
    expect(comeco()).toMatchObject({ restante: { white: 60_000, black: 60_000 }, desde: 200_000 });
    const sala = jogar(comeco(), [['g1f3', 210_000]]);
    expect(sala.restante).toEqual({ white: 52_000, black: 60_000 });
    expect(tempoNaSala(sala, 'black', 215_000)).toBe(55_000);
    expect(tempoNaSala(sala, 'white', 215_000)).toBe(52_000);
  });

  test('lance que chega depois do tempo não vale', () => {
    const sala = atender(comeco(), 'ana', { tipo: 'jogar', uci: 'g1f3', em: 2 }, 260_000);
    expect(sala).toMatchObject({ fim: { resultado: '0-1', motivo: 'tempo' } });
    expect(sala.lances).toHaveLength(2);
  });

  test('avisar que o tempo acabou só funciona quando acabou', () => {
    const sala = comeco();
    expect(atender(sala, 'rui', { tipo: 'tempo' }, 259_999)).toBe(sala);
    expect(atender(sala, 'rui', { tipo: 'tempo' }, 260_000).fim?.motivo).toBe('tempo');
  });

  test('cair não dá nem tira tempo: ele é o do servidor', () => {
    const sala = comeco();
    // Ana some por 40 segundos, volta e joga.
    const depois = atender(sala, 'ana', { tipo: 'jogar', uci: 'g1f3', em: 2 }, 240_000);
    expect(depois.restante.white).toBe(60_000 - 40_000 + 2_000);
  });

  test('relógio do servidor que anda para trás não dá tempo a ninguém', () => {
    expect(tempoNaSala(comeco(), 'white', 100_000)).toBe(60_000);
  });
});

describe('empate, desistência e revanche', () => {
  const comeco = () =>
    jogar(cheia(), [
      ['e2e4', 0],
      ['e7e5', 0],
    ]);

  test('empate precisa dos dois, e jogar recusa a oferta do rival', () => {
    const oferta = atender(comeco(), 'rui', { tipo: 'empate' }, 0);
    expect(oferta.empate).toBe('black');
    expect(atender(oferta, 'rui', { tipo: 'empate' }, 0)).toBe(oferta);
    expect(atender(oferta, 'ana', { tipo: 'empate' }, 0).fim?.motivo).toBe('acordo');
    expect(atender(oferta, 'ana', { tipo: 'recusar' }, 0).empate).toBeNull();
    expect(jogar(oferta, [['g1f3', 0]]).empate).toBeNull();
  });

  test('quem desiste perde', () => {
    expect(atender(comeco(), 'rui', { tipo: 'desistir' }, 0).fim).toEqual({
      resultado: '1-0',
      motivo: 'desistência',
    });
  });

  test('revanche nasce uma vez, com os lados trocados', () => {
    const fim = atender(comeco(), 'rui', { tipo: 'desistir' }, 0);
    const um = atender(fim, 'ana', { tipo: 'revanche' }, 0);
    expect(criarRevanche(um, 'n')).toBeNull();
    const dois = atender(um, 'rui', { tipo: 'revanche' }, 0);
    expect(criarRevanche(dois, 'n')).toMatchObject({
      jogadores: { white: 'rui', black: 'ana' },
      nomes: { white: 'Rui', black: 'Ana' },
      lances: [],
    });
    expect(criarRevanche({ ...dois, proxima: 'n' }, 'm')).toBeNull();
    expect(erro(() => atender(comeco(), 'ana', { tipo: 'revanche' }, 0))).toMatch(/não acabou/);
  });
});
