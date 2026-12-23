import { expect, test } from 'vitest';
import { fileiraSorteada, lancesLegais, Partida } from '../src/index.ts';

test('fileira sorteada: peças completas, bispos em cores diferentes, espelhada e sem roque', () => {
  const vistas = new Set<string>();
  for (let i = 0; i < 400; i++) {
    const fen = fileiraSorteada();
    const [pretas = '', , , , , , , resto = ''] = fen.split('/');
    expect([...pretas].sort().join('')).toBe('bbknnqrr');
    expect(resto).toBe(`${pretas.toUpperCase()} w - - 0 1`);
    expect((pretas.indexOf('b') + pretas.lastIndexOf('b')) % 2).toBe(1);
    // Dois lances para cada peão e pelo menos um salto de cavalo.
    expect(lancesLegais(Partida.nova(fen).posicao).length).toBeGreaterThan(16);
    vistas.add(pretas);
  }
  expect(vistas.size).toBeGreaterThan(250);
});
