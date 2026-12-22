import { expect, test } from 'vitest';
import {
  analisarPartida,
  type Avaliacao,
  chance,
  comentarioValido,
  comentarLance,
  dicas,
  type LanceAnalisado,
  licaoPrincipal,
  momentosDecisivos,
  Partida,
  precisao,
} from '../src/index.ts';

const cp = (valor: number, lances: string): Avaliacao[number] => ({
  nota: { cp: valor },
  lances: lances.split(' '),
});

// Depois de 1.e4 e5 2.Cf3 Cc6 3.Cxe5 o cavalo se perde.
const partida = Partida.deLances('e2e4 e7e5 g1f3 b8c6 f3e5 c6e5'.split(' '));
const avaliacoes: Avaliacao[] = [
  [cp(30, 'e2e4 e7e5')],
  [cp(-30, 'e7e5 g1f3')],
  [cp(30, 'g1f3 b8c6')],
  [cp(-30, 'b8c6 f1b5')],
  [cp(30, 'f1b5 a7a6')],
  [cp(280, 'c6e5 d2d4 e5c6')],
  [cp(-280, 'd2d4 e5c6')],
];
const analisados = analisarPartida(partida, avaliacoes, 4);

const comentar = (i: number) =>
  comentarLance({
    antes: partida.posicoes[i] as Partida['posicao'],
    lance: analisados[i] as LanceAnalisado,
    melhor: avaliacoes[i]?.[0]?.lances ?? [],
    resposta: avaliacoes[i + 1]?.[0]?.lances ?? [],
  });

test('chance de vitória', () => {
  expect(chance({ cp: 0 })).toBe(50);
  expect(chance({ cp: 100 })).toBeCloseTo(59.1, 1);
  expect(chance({ mate: 2 })).toBe(100);
  expect(chance({ mate: -1 })).toBe(0);
});

test('teoria, erro grave, momento e precisão', () => {
  expect(analisados.map((l) => l.classe)).toEqual([
    'teoria',
    'teoria',
    'teoria',
    'teoria',
    'grave',
    'melhor',
  ]);
  expect(momentosDecisivos(analisados, 'white')).toEqual([4]);
  expect(momentosDecisivos(analisados, 'black')).toEqual([]);
  expect(precisao(analisados, 'black')).toBeGreaterThan(98);
  expect(precisao(analisados, 'white')).toBeLessThan(80);
});

test('explica o erro com o que o código provou', () => {
  const erro = comentar(4);
  expect(erro?.texto).toBe('O cavalo de e5 pode ser tomado com Cxe5.');
  expect(erro?.habito).toBe('casa-atacada');
  expect(
    licaoPrincipal([{ lance: analisados[4] as LanceAnalisado, comentario: erro }]),
  ).toMatchObject({ habito: 'casa-atacada', vezes: 1 });
  // Sem nada provado, não há comentário.
  expect(comentar(0)).toBeNull();
});

test('o validador barra casa, peça e lance inexistentes', () => {
  const { posicoes } = partida;
  expect(comentarioValido('O cavalo de e5 pode ser tomado com Cxe5.', posicoes, ['Cxe5'])).toBe(
    true,
  );
  expect(comentarioValido('A torre de e5 pode ser tomada.', posicoes, [])).toBe(false);
  expect(comentarioValido('Permite Dxf7.', posicoes, ['Cxe5'])).toBe(false);
  expect(comentarioValido('Jogue e4.', posicoes, ['Cxe5'])).toBe(false);
  expect(comentarioValido('Permite O-O.', posicoes, ['Cxe5'])).toBe(false);
});

test('a dica só entrega o lance no último passo', () => {
  const [pergunta, tema, peca, lance] = dicas(
    Partida.deLances('e2e4 e7e5 f1c4 b8c6 d1h5 g8f6'.split(' ')).posicao,
    ['h5f7'],
  );
  for (const passo of [pergunta, tema]) expect(passo).not.toMatch(/[a-h][1-8]/);
  expect(tema).toBe('Há um mate.');
  expect(peca).toBe('Olhe para a dama de h5.');
  expect(lance).toBe('O lance é Dxf7#.');
});
