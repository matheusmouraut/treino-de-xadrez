import { describe, expect, test } from 'vitest';
import {
  type Cor,
  paradaDoPlano,
  Partida,
  type Plano,
  PLANOS,
  planoPorId,
  planosPossiveis,
  proximoPasso,
} from '../src/index.ts';
import referencia from './planos-referencia.json' with { type: 'json' };

const jogar = (partida: Partida, sans: string) =>
  sans.split(' ').reduce((p, san) => p.jogarSan(san), partida);

describe('125 posições de plano: ideia esperada e condição de parada', () => {
  test('cinco por plano, sem repetir posição', () => {
    expect(referencia).toHaveLength(125);
    expect(new Set(referencia.map((r) => r.fen ?? r.lances)).size).toBe(125);
    for (const { id } of PLANOS) {
      expect(referencia.filter((r) => r.plano === id)).toHaveLength(5);
    }
  });

  for (const [i, r] of referencia.entries()) {
    test(`${i + 1}. ${r.plano}: ${r.fen ?? r.lances}`, () => {
      const cor = r.cor as Cor;
      const partida = r.fen ? Partida.nova(r.fen) : jogar(Partida.nova(), r.lances as string);
      expect(partida.vez).toBe(cor);
      expect(planosPossiveis(partida.posicao, cor).map((c) => c.plano.id)).toContain(r.plano);
      const plano = planoPorId(r.plano) as Plano;
      expect(paradaDoPlano(plano, partida.posicao, cor)).toBeNull();
      expect(paradaDoPlano(plano, jogar(partida, r.ate).posicao, cor)).toBe(r.motivo);
    });
  }
});

test('o passo do plano fala das casas do lado de quem joga', () => {
  const plano = planoPorId('carlsbad-minoria') as Plano;
  expect(proximoPasso(plano, Partida.nova().posicao, 'white')?.passo.texto).toContain('b4');
  expect(proximoPasso(plano, Partida.nova().posicao, 'black')?.passo.texto).toContain('b5');
});
