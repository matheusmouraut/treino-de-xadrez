import { describe, expect, test } from 'vitest';
import { comparar, medirPartida, Partida, resumir } from '../src/index.ts';

const jogar = (texto: string) =>
  texto.split(' ').reduce((p, san) => p.jogarSan(san), Partida.nova());

// Partida inventada para o teste: roques opostos, damas trocadas e um xeque.
const LONGA = jogar(
  'e4 e5 Nf3 Nc6 Bc4 Bc5 d3 d6 Nc3 Nf6 Bg5 h6 Be3 Bxe3 fxe3 O-O Qd2 Be6 O-O-O Bxc4 dxc4 a6 g4 b5 ' +
    'g5 hxg5 Qxd6 cxd6 Nxg5 bxc4 Rxd6 Qxd6 Nf7 Kxf7 Rf1 Ke7 Rf3 a5 Rg3 Qd2+ Kb1 Qe1+',
);

describe('medidas de estilo', () => {
  test('partida curta não diz nada sobre estilo', () => {
    expect(medirPartida(jogar('e4 e5 Nf3 Nc6'), 'white')).toBeNull();
  });

  test('conta roque, lado oposto e avanço contra o rei', () => {
    expect(medirPartida(LONGA, 'white')).toMatchObject({
      grande: 1,
      opostos: 1,
      tempestade: 2,
      xeques: 0,
      duracao: 21,
    });
    expect(medirPartida(LONGA, 'black')).toMatchObject({ grande: 0, opostos: 1, entrega: 0 });
  });

  test('material a menos só conta quando dura', () => {
    expect(medirPartida(LONGA, 'white')?.entrega).toBe(1);
    // Troca de damas pela metade não é entrega.
    expect(medirPartida(LONGA, 'black')?.entrega).toBe(0);
  });

  test('resumo ignora o que não foi medido, e a comparação é em desvios', () => {
    const m = medirPartida(LONGA, 'white');
    if (!m) throw new Error('sem medida');
    const perfil = resumir([m, { ...m, grande: null }, { ...m, grande: 0 }]);
    expect(perfil.grande).toMatchObject({ media: 0.5, n: 2 });
    const base = { ...perfil, grande: { media: 0, desvio: 0.25, n: 100 } };
    expect(comparar(perfil, base).grande).toBe(2);
  });
});
