import { expect, test } from 'vitest';
import {
  abrirMontagem,
  fecharMontagem,
  FEN_INICIAL,
  pecaNaCasa,
  porNaCasa,
  roquesPossiveis,
  TABULEIRO_VAZIO,
} from '../src/index.ts';

test('monta, troca e tira peças', () => {
  const rei = porNaCasa(TABULEIRO_VAZIO, 'e1', { cor: 'white', peca: 'king' });
  expect(rei).toBe('8/8/8/8/8/8/8/4K3');
  expect(pecaNaCasa(rei, 'e1')).toEqual({ cor: 'white', peca: 'king' });
  expect(porNaCasa(rei, 'e1', { cor: 'black', peca: 'queen' })).toBe('8/8/8/8/8/8/8/4q3');
  expect(porNaCasa(rei, 'e1', null)).toBe(TABULEIRO_VAZIO);
});

test('diz o que falta para a posição valer', () => {
  const fechar = (pecas: string, vez: 'white' | 'black' = 'white') =>
    fecharMontagem({ pecas, vez, roques: [] });
  expect(fechar(TABULEIRO_VAZIO)).toEqual({ erro: 'O tabuleiro está vazio.' });
  expect(fechar('8/8/8/8/8/8/8/4K3')).toEqual({ erro: 'Precisa haver um rei de cada cor.' });
  expect(fechar('P3k3/8/8/8/8/8/8/4K3')).toHaveProperty('erro', expect.stringContaining('Peão'));
  expect(fechar('4k3/8/8/8/8/8/8/4RK2')).toHaveProperty('erro', expect.stringContaining('xeque'));
  expect(fechar('4k3/8/8/8/8/8/8/4RK2', 'black')).toEqual({
    fen: '4k3/8/8/8/8/8/8/4RK2 b - - 0 1',
  });
});

test('a posição inicial vai e volta, e o roque exige rei e torre em casa', () => {
  const inicial = abrirMontagem(FEN_INICIAL);
  expect(fecharMontagem(inicial)).toEqual({ fen: FEN_INICIAL });
  const semTorre = { ...inicial, pecas: porNaCasa(inicial.pecas, 'h1', null) };
  expect(roquesPossiveis(semTorre.pecas)).toEqual(['Q', 'k', 'q']);
  expect(fecharMontagem(semTorre)).toHaveProperty('fen', expect.stringContaining(' w Qkq '));
  expect(abrirMontagem('bom dia').pecas).toBe(TABULEIRO_VAZIO);
});
