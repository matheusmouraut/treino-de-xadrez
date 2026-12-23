import { describe, expect, test } from 'vitest';
import { juntar, textoFixo } from '../src/index.ts';

describe('juntar o que mudou em dois aparelhos', () => {
  test('texto fixo ignora a ordem dos campos e o que é indefinido', () => {
    expect(textoFixo({ b: 1, a: [{ d: undefined, c: 'é' }] })).toBe(
      textoFixo({ a: [{ c: 'é' }], b: 1 }),
    );
    expect(textoFixo({ a: 1 })).not.toBe(textoFixo({ a: '1' }));
    expect(textoFixo([1, 2])).not.toBe(textoFixo([2, 1]));
  });

  test('partida terminada vence a aberta, mesmo mais velha', () => {
    const aberta = { fim: null, atualizada: 9 };
    const fechada = { fim: { resultado: '1-0' }, atualizada: 5 };
    expect(juntar('partidas', aberta, fechada)).toBe(fechada);
    expect(juntar('partidas', fechada, aberta)).toBe(fechada);
  });

  test('cartão fica com a revisão mais nova, e força, com mais partidas', () => {
    const velho = { memoria: { visto: 1 } };
    const novo = { memoria: { visto: 2 } };
    expect(juntar('cartoes', novo, velho)).toBe(novo);
    expect(juntar('cartoes', velho, novo)).toBe(novo);
    expect(juntar('cartoes', { memoria: { visto: null } }, velho)).toBe(velho);
    expect(juntar('forcas', { partidas: 3 }, { partidas: 8 })).toEqual({ partidas: 8 });
  });

  test('mexer vence apagar, e apagar nos dois apaga', () => {
    expect(juntar('marcas', null, { nota: 'x' })).toEqual({ nota: 'x' });
    expect(juntar('marcas', { nota: 'x' }, null)).toEqual({ nota: 'x' });
    expect(juntar('marcas', null, null)).toBeNull();
  });

  test('leitura soma as seções lidas dos dois', () => {
    expect(
      juntar(
        'leituras',
        { quando: 2, secao: 'b', lidas: ['a'] },
        { quando: 1, secao: 'c', lidas: ['d'] },
      ),
    ).toEqual({ quando: 2, secao: 'b', lidas: ['d', 'a'] });
  });

  test('empate dá o mesmo resultado nos dois aparelhos', () => {
    const [x, y] = [
      { quando: 1, n: 'x' },
      { quando: 1, n: 'y' },
    ];
    // Quem chega depois aceita o que já está no servidor.
    expect(juntar('repertorio', x, y)).toBe(y);
  });
});
