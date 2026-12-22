import { expect, test } from 'vitest';
import {
  type Estado,
  faltaParaFirme,
  type Habilidade,
  HABILIDADES,
  type EventoGravado,
  montarMapa,
  provasDosEventos,
  type Prova,
} from '../src/index.ts';

const DIA = 86_400_000;
const INICIO = Date.UTC(2026, 0, 5, 15);
let n = 0;
const prova = (dia: number, acertou: boolean, mais: Partial<Prova> = {}): Prova => ({
  habilidade: 'garfo',
  acertou,
  comAjuda: false,
  contexto: 'partida',
  fonte: `partida-${n++}`,
  quando: INICIO + dia * DIA,
  ...mais,
});
const estado = (provas: Prova[], h: Habilidade = 'garfo', depois = 0): Estado =>
  montarMapa(provas, (provas.at(-1)?.quando ?? INICIO) + depois * DIA).find(
    (x) => x.habilidade === h,
  )?.estado as Estado;
const acertos = (...dias: number[]) => dias.map((d) => prova(d, true));

test('sem prova e com uma prova, ainda não sei', () => {
  expect(estado([])).toBe('nao-sei');
  expect(estado([prova(0, true)])).toBe('nao-sei');
  expect(estado([prova(0, false)])).toBe('nao-sei');
});

test('uma única prova nunca muda o estado, em 1.500 histórias sorteadas', () => {
  let semente = 7;
  const acaso = () => (semente = (semente * 48271) % 2147483647) / 2147483647;
  const vistos = new Set<Estado>();
  for (let h = 0; h < 1500; h++) {
    const tendencia = acaso();
    const historia: Prova[] = [];
    const estados: Estado[] = ['nao-sei'];
    let dia = 0;
    for (let i = 0; i < 9; i++) {
      dia += acaso() * 4;
      historia.push(
        prova(dia, acaso() < tendencia, {
          comAjuda: acaso() < 0.2,
          contexto: acaso() < 0.2 ? 'revisao' : 'partida',
        }),
      );
      estados.push(estado(historia));
      vistos.add(estados.at(-1) as Estado);
    }
    // Toda mudança foi anunciada pela prova anterior: não há duas seguidas.
    for (let i = 2; i < estados.length; i++) {
      if (estados[i] !== estados[i - 1]) expect(estados[i - 1]).toBe(estados[i - 2]);
    }
    // Estado assentado: repete a tendência até firmar e testa a prova contrária.
    const ultimo = historia.at(-1) as Prova;
    const acertou = tendencia > 0.5;
    const assentada = [
      ...historia,
      ...Array.from({ length: 8 }, (_, i) =>
        prova(0, acertou, { quando: ultimo.quando + (i + 1) * DIA }),
      ),
    ];
    const contraria = prova(0, !acertou, { quando: ultimo.quando + 9 * DIA });
    expect(estado([...assentada, contraria])).toBe(estado(assentada));
  }
  expect([...vistos].sort()).toEqual(['firme', 'indo-bem', 'nao-sei', 'oscila', 'treinar']);
});

test('a mesma partida conta como uma fonte só', () => {
  const daMesma = Array.from({ length: 8 }, () => prova(0, false, { fonte: 'uma' }));
  expect(estado(daMesma)).toBe('nao-sei');
});

test('firme pede três acertos sem ajuda, outro dia e sete dias', () => {
  expect(faltaParaFirme(acertos(0, 0.01, 0.02))).toEqual(['um acerto em outro dia']);
  expect(faltaParaFirme(acertos(0, 1, 2))).toEqual(['um acerto depois de sete dias']);
  expect(faltaParaFirme(acertos(0, 1, 8))).toEqual([]);
  expect(estado(acertos(0, 1, 2, 3, 4))).toBe('indo-bem');
  expect(estado(acertos(0, 1, 2, 3, 8, 9))).toBe('firme');
});

test('acerto com ajuda ou logo depois de ver a resposta não firma nada', () => {
  const ajudados = Array.from({ length: 10 }, (_, i) => prova(i, true, { comAjuda: true }));
  const revistos = Array.from({ length: 10 }, (_, i) => prova(i, true, { contexto: 'revisao' }));
  expect(estado(ajudados)).not.toBe('firme');
  expect(estado(revistos)).toBe('nao-sei');
});

test('erro repetido entra no treino, erro solto só é observado', () => {
  expect(estado([prova(0, false), prova(1, true)])).toBe('nao-sei');
  expect(estado([0, 1, 2, 3, 4].map((d) => prova(d, false)))).toBe('treinar');
});

test('sem prática vira vale revisar, e não piora', () => {
  const historia = acertos(0, 1, 2, 3, 8, 9);
  expect(estado(historia, 'garfo', 5)).toBe('firme');
  expect(estado(historia, 'garfo', 200)).toBe('revisar');
});

test('uma área não muda o estado de outra', () => {
  const erros = [0, 1, 2, 3, 4].map((d) => prova(d, false));
  for (const { habilidade, estado: e } of montarMapa(erros, INICIO + 4 * DIA)) {
    if (habilidade !== 'garfo')
      expect([HABILIDADES[habilidade].nome, e]).toEqual([HABILIDADES[habilidade].nome, 'nao-sei']);
  }
});

test('um dia de treino é uma prova só, e precisa de três exercícios', () => {
  const feito = (dia: number, acertou: boolean): EventoGravado => ({
    tipo: 'exercicio-feito',
    id: `${n++}`,
    versao: 1,
    quando: INICIO + dia * DIA,
    exercicio: 'x',
    habilidades: ['garfo'],
    modo: 'misto',
    acertou,
    dicas: 0,
    ms: 5000,
    rating: 900,
  });
  expect(provasDosEventos([feito(0, true), feito(0, true)])).toEqual([]);
  const muitos = Array.from({ length: 100 }, () => feito(0, true));
  expect(provasDosEventos(muitos)).toHaveLength(1);
  expect(estado(provasDosEventos(muitos))).toBe('nao-sei');
  const [prova1] = provasDosEventos([feito(0, true), feito(0, false), feito(0, false)]);
  expect(prova1).toMatchObject({ acertou: false, contexto: 'misto' });
});
