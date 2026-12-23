import { expect, test } from 'vitest';
import {
  compararComArvore,
  conflitam,
  lacunas,
  lerPartidas,
  type LinhasDeAbertura,
  montarArvore,
  numerada,
  Partida,
} from '../src/index.ts';

const ucis = (texto: string) =>
  texto.split(' ').reduce((p, san) => p.jogarSan(san), Partida.nova()).ucis;
const abertura = (id: string, cor: 'white' | 'black', ...linhas: string[]): LinhasDeAbertura => ({
  id,
  cor,
  linhas: linhas.map((l, i) => ({ id: `${id}-${i + 1}`, lances: ucis(l) })),
});
const italiana = abertura(
  'italiana',
  'white',
  'e4 e5 Nf3 Nc6 Bc4 Bc5 c3',
  'e4 e5 Nf3 Nc6 Bc4 Nf6 d3',
);
const espanhola = abertura('espanhola', 'white', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4');
const siciliana = abertura('siciliana', 'white', 'e4 c5 Nf3 d6 d4');
const dama = abertura('dama', 'white', 'd4 d5 c4 e6 Nc3');
const caro = abertura('caro', 'black', 'e4 c6 d4 d5');
const todas = [italiana, espanhola, siciliana, dama, caro];
const arvore = montarArvore('white', [italiana]);
const partida = (id: string, texto: string, quando = 0) => ({
  id,
  cor: 'white' as const,
  lances: ucis(texto),
  quando,
});

test('só conflitam as que pedem lances diferentes na mesma posição minha', () => {
  expect(conflitam(italiana, espanhola)).toBe(true);
  expect(conflitam(italiana, dama)).toBe(true);
  expect(conflitam(italiana, siciliana)).toBe(false);
  expect(conflitam(italiana, caro)).toBe(false);
});

test('a lacuna é a resposta do rival que outra abertura compatível cobre', () => {
  expect(lacunas('white', [italiana], todas)).toEqual([
    { lances: ['e2e4', 'c7c5'], aberturas: ['siciliana'] },
  ]);
  expect(lacunas('white', [], todas)).toEqual([]);
});

test('diz quem saiu das linhas primeiro', () => {
  const ver = (texto: string) => compararComArvore(arvore, ucis(texto));
  expect(ver('e4 e5 Nf3 Nc6 Bb5 a6')).toMatchObject({ tipo: 'eu', lance: 4, esperados: ['f1c4'] });
  expect(ver('e4 e5 Nf3 d6 d4')).toMatchObject({ tipo: 'rival', lance: 3 });
  expect(ver('e4 e5 Nf3 Nc6 Bc4 Bc5 c3 d6 d4')).toMatchObject({
    tipo: 'fim',
    linhas: ['italiana-1'],
  });
  expect(ver('e4 e5')).toMatchObject({ tipo: 'fim' });
});

test('outra ordem de lances continua no repertório', () => {
  expect(compararComArvore(arvore, ucis('e4 Nc6 Nf3 e5 Bc4 Nf6 d3')).tipo).toBe('rival');
  const comAsDuas = montarArvore('white', [italiana, abertura('x', 'white', 'e4 Nc6 Nf3 d6')]);
  expect(compararComArvore(comAsDuas, ucis('e4 Nc6 Nf3 e5 Bc4 Nf6 d3')).tipo).toBe('fim');
});

test('junta as partidas pela posição, a mais recente primeiro, sem contar o primeiro lance', () => {
  const { ocorrencias, porLinha } = lerPartidas(arvore, [
    partida('velha', 'e4 e5 Nf3 d6 d4', 1),
    partida('nova', 'e4 e5 Nf3 d6 Bc4', 2),
    partida('outra', 'd4 d5', 3),
    partida('minha', 'e4 e5 Nf3 Nc6 Bb5', 4),
    { ...partida('pretas', 'e4 e5 Nf3 d6'), cor: 'black' },
  ]);
  expect(ocorrencias).toHaveLength(2);
  expect(ocorrencias[0]).toMatchObject({ tipo: 'rival', vezes: 2, partidaId: 'nova' });
  expect(ocorrencias[1]).toMatchObject({ tipo: 'eu', vezes: 1, partidaId: 'minha' });
  expect(porLinha.get('italiana-1')).toBe(3);
});

test('numera os lances em português', () => {
  expect(numerada(ucis('e4 e5 Nf3'))).toBe('1.e4 e5 2.Cf3');
});
