import { expect, test } from 'vitest';
import { lerDescritivo, lerLinhaDescritiva, posicaoDeFen, FEN_INICIAL } from '../src/index.ts';

const ler = (fen: string, texto: string) =>
  lerLinhaDescritiva(
    posicaoDeFen(fen),
    texto.split(', ').map((t) => {
      const lance = lerDescritivo(t);
      if (!lance) throw new Error(`Não li: ${t}`);
      return lance;
    }),
  );

test('a casa é contada do lado de quem joga', () => {
  expect(ler(FEN_INICIAL, 'P - K 4, P - K 4, Kt - K B 3, Kt - Q B 3, B - Kt 5')).toMatchObject({
    ucis: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5'],
    ambigua: false,
  });
});

test('roque, captura e peão com coluna', () => {
  const linha = 'P - Q 4, P - Q 4, P - Q B 4, P x P, Kt - K B 3, Kt - K B 3, P - K 3, P - K 3';
  const { ucis } = ler(FEN_INICIAL, `${linha}, B x P, B - K 2, O - O, O - O`);
  expect(ucis.slice(-4)).toEqual(['f1c4', 'f8e7', 'e1g1', 'e8g8']);
});

test('o que vem depois decide um lance de dois sentidos', () => {
  const fen = '4k3/8/8/8/2p2p2/8/8/2B1K1N1 b - - 0 1';
  expect(ler(fen, 'P - B 6')).toMatchObject({ ambigua: true });
  expect(ler(fen, 'P - B 6, Kt x P')).toMatchObject({ ucis: ['f4f3', 'g1f3'], ambigua: false });
});

test('origem entre parênteses e lado da peça', () => {
  const fen = '4k3/8/5R2/8/8/8/8/R4RK1 w - - 0 1';
  expect(ler('4k3/8/8/8/8/8/6K1/R6R w - - 0 1', 'K R - K 1').ucis).toEqual(['h1e1']);
  expect(ler(fen, 'R (B 6) - B 5').ucis).toEqual(['f6f5']);
});

test('promoção escrita entre parênteses e texto que não é lance', () => {
  expect(ler('8/P5k1/8/8/8/8/8/K7 w - - 0 1', 'P - R 8 (Kt)').ucis).toEqual(['a7a8n']);
  expect(lerDescritivo('the Rook')).toBeNull();
});
