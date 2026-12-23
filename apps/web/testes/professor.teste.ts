import { comentarioValido, Partida, planosPossiveis } from '@xadrez/core';
import { conectarStockfish } from '@xadrez/motores';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { stockfishNoNode } from '../../../packages/motores/testes/nos.ts';
import { type Analista, pensar } from '../src/professor/pensar.ts';

const canal = stockfishNoNode();
let motor: Analista;
beforeAll(async () => {
  motor = await conectarStockfish(canal);
});
afterAll(() => canal.encerrar());

test('sob ameaça o plano espera, e o aviso cita o que existe', async () => {
  // A dama branca ataca f7 com o bispo: mate em um se as pretas não responderem.
  const partida = Partida.deLances('e2e4 e7e5 f1c4 b8c6 d1h5'.split(' '));
  const conselho = await pensar(motor, { partida, cor: 'black', planoId: 'desenvolver' });
  expect(conselho.aviso).toMatchObject({ tipo: 'ameaca' });
  if (conselho.aviso?.tipo === 'ameaca') {
    expect(conselho.aviso.texto).toMatch(/mate/);
    expect(comentarioValido(conselho.aviso.texto, partida.posicoes, ['Dxf7'])).toBe(true);
  }
  expect(conselho.dicas).toHaveLength(4);
});

test('avisa o erro da pessoa quando ainda dá para voltar', async () => {
  // 3.Cxe5 perde o cavalo, e as pretas tomam: o lance perdeu a peça.
  const partida = Partida.deLances('e2e4 e7e5 g1f3 b8c6 f3e5 c6e5'.split(' '));
  const conselho = await pensar(motor, { partida, cor: 'white', planoId: null });
  expect(conselho.aviso).toMatchObject({ tipo: 'meu-erro', lance: 'Nxe5' });
  expect(conselho.situacao).toEqual({ tipo: 'nenhum' });
});

test('explica o lance da pessoa e o do adversário, e as falas chegam antes dos planos', async () => {
  const partida = Partida.deLances('e2e4 e7e5 g1f3 b8c6'.split(' '));
  const ordem: string[] = [];
  const memoria = new Map();
  const conselho = await pensar(motor, {
    partida,
    cor: 'white',
    planoId: null,
    memoria,
    aoFalar: ({ meu, dele }) => ordem.push(`${meu?.san} ${dele?.san}`),
  });
  expect(ordem).toEqual(['Cf3 Cc6']);
  // Linha do curso: vale a nota escrita quando a posição está no livro, e aqui não há livro.
  expect(conselho.meu).toMatchObject({ san: 'Cf3', casa: 'f3', indice: 2 });
  expect(conselho.meu?.porque).toContain('Ataca o peão de e5.');
  expect(conselho.dele?.porque).toContain('Protege o peão de e5.');
  expect(memoria.size).toBe(3);
});

test('em lance bom, a explicação não conta a continuação', async () => {
  const partida = Partida.deLances('e2e4 e7e5 f1c4 a7a6'.split(' '));
  const { meu } = await pensar(motor, { partida, cor: 'white', planoId: null });
  expect(meu?.porque).not.toMatch(/prepara/i);
});

test('cancelar larga a análise no meio', async () => {
  const parar = new AbortController();
  parar.abort();
  const pedido = {
    partida: Partida.nova(),
    cor: 'white' as const,
    planoId: null,
    sinal: parar.signal,
  };
  await expect(pensar(motor, pedido)).rejects.toThrow();
  expect(planosPossiveis(Partida.nova().posicao, 'white')[0]?.plano.id).toBe('desenvolver');
});
