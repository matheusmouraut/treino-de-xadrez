import { describe, expect, test } from 'vitest';
import { grifar, lerPgnComentado } from '../src/index.ts';

const ESTUDO = `[Event "Estudo"]
[White "Ana"]
[Black "Rui"]
[Date "2020.??.??"]
[Result "*"]

{ Comece pelo centro. } 1. e4 e5 2. Nf3 $1 { [%cal Gf3e5] Ataca e5. } (2. f4 exf4 (2... d5 3. exd5) 3. Nf3) 2... Nc6 3. O-O *

[White "?"]
[Black "?"]
[FEN "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1"]

1. e4 Ke7 *`;

describe('PGN comentado', () => {
  const [primeira, segunda] = lerPgnComentado(ESTUDO);
  test('guarda comentários, sinais e variantes dentro de variantes', () => {
    expect(primeira?.titulo).toBe('Ana x Rui');
    expect(primeira?.detalhe).toBe('Estudo, 2020');
    expect(primeira?.blocos).toEqual([
      { t: 'p', pt: 'Comece pelo centro.' },
      { t: 'lances', pt: '1. [[0]] [[1]]' },
      { t: 'lances', pt: '2. [[2]]!' },
      { t: 'p', pt: 'Ataca e5.' },
      { t: 'p', pt: '(2. [[3]] [[4]] (2... [[5]] 3. [[6]]) 3. [[7]])' },
      // O roque impossível encerra a linha sem perder o que veio antes.
      { t: 'lances', pt: '2... [[8]]' },
    ]);
    expect(primeira?.nos.map(([pai, , san]) => [pai, san])).toEqual([
      [-1, 'e4'],
      [0, 'e5'],
      [1, 'Nf3'],
      [1, 'f4'],
      [3, 'exf4'],
      [3, 'd5'],
      [5, 'exd5'],
      [4, 'Nf3'],
      [2, 'Nc6'],
    ]);
  });
  test('começa da posição do arquivo', () => {
    expect(segunda?.titulo).toBe('Sem nome');
    expect(segunda?.fen).toContain('4P3/4K3');
  });
  test('arquivo sem partida não devolve nada', () => {
    expect(lerPgnComentado('bom dia')).toEqual([]);
  });
});

test('grifa as palavras pedidas, com acento e plural', () => {
  const partes = grifar('O peão passado vale muito nos finais de peões.', 'peões passados');
  expect(partes.filter((p) => p.grifo).map((p) => p.texto)).toEqual(['peão', 'passado', 'peões']);
  expect(partes.map((p) => p.texto).join('')).toBe(
    'O peão passado vale muito nos finais de peões.',
  );
});
