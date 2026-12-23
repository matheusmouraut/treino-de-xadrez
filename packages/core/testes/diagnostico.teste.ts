import { expect, test } from 'vitest';
import {
  comecoDaSemana,
  compararMedidas,
  diasAteConferir,
  type Evento,
  type EventoGravado,
  type Habilidade,
  LISTA_DE_HABILIDADES,
  lerRelatorio,
  lerSondagem,
  MAXIMO_DE_PERGUNTAS,
  medirPrevisao,
  montarMapa,
  PRE_REQUISITOS,
  prioridades,
  type Prova,
  proximaPergunta,
  type RespostaDeSondagem,
  respostasEmAberto,
  SONDADAS,
  temaDaSemana,
} from '../src/index.ts';

const DIA = 86_400_000;
/** Quarta-feira, 15h. */
const AGORA = new Date(2026, 11, 23, 15).getTime();
const sorteio = (semente: number) => () => (semente = (semente * 48271) % 2147483647) / 2147483647;
const normal = (acaso: () => number) =>
  Math.sqrt(-2 * Math.log(acaso())) * Math.cos(2 * Math.PI * acaso());
let n = 0;
const gravar = (e: Evento, quando: number): EventoGravado => ({
  ...e,
  id: `e${n++}`,
  versao: 1,
  quando,
});
const analisada = (dia: number, provas: [Habilidade, boolean][]): EventoGravado => {
  const quando = AGORA - dia * DIA;
  const partidaId = `p${dia}`;
  return gravar(
    {
      tipo: 'partida-analisada',
      partidaId,
      provas: provas.map(([habilidade, acertou]) => ({
        habilidade,
        acertou,
        comAjuda: false,
        contexto: 'partida',
        fonte: partidaId,
        quando,
      })),
    },
    quando,
  );
};

function simular(palpite: number, verdade: (h: number) => number, acaso: () => number) {
  const respostas: RespostaDeSondagem[] = [];
  for (;;) {
    const p = proximaPergunta(palpite, respostas);
    if (!p) return respostas;
    const chance = 1 / (1 + 10 ** ((p.rating - verdade(SONDADAS.indexOf(p.habilidade))) / 400));
    respostas.push({ ...p, acertou: acaso() < chance });
  }
}

test('a sondagem passa por todas as habilidades, para sozinha e acerta o nível', () => {
  const acaso = sorteio(11);
  const erros: number[] = [];
  const doPalpite: number[] = [];
  let dentro = 0;
  for (let i = 0; i < 400; i++) {
    const geral = 1200 + 350 * normal(acaso);
    const proprias = SONDADAS.map(() => geral + 200 * normal(acaso));
    const real = proprias.reduce((a, b) => a + b, 0) / proprias.length;
    const respostas = simular(1200, (h) => proprias[h] as number, acaso);
    expect(respostas.length).toBeLessThanOrEqual(MAXIMO_DE_PERGUNTAS);
    expect(new Set(respostas.map((r) => r.habilidade)).size).toBe(SONDADAS.length);
    const { nivel, desvio } = lerSondagem(1200, respostas);
    erros.push(Math.abs(nivel - real));
    doPalpite.push(Math.abs(1200 - real));
    if (Math.abs(nivel - real) <= 1.28 * desvio) dentro++;
  }
  const media = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  expect(media(erros)).toBeLessThan(media(doPalpite) / 2);
  // A margem anunciada é de 80%.
  expect(dentro / 400).toBeGreaterThan(0.74);
  expect(dentro / 400).toBeLessThan(0.88);
});

test('repetir a sondagem sem mudar de nível quase nunca diz que mudou', () => {
  const acaso = sorteio(5);
  let falsos = 0;
  let achou = 0;
  for (let i = 0; i < 300; i++) {
    const medir = (nivel: number) =>
      lerSondagem(
        1200,
        simular(1200, () => nivel, acaso),
      );
    if (compararMedidas(medir(1300), medir(1300)) !== 'igual') falsos++;
    if (compararMedidas(medir(1000), medir(1500)) === 'subiu') achou++;
  }
  expect(falsos / 300).toBeLessThan(0.2);
  expect(achou / 300).toBeGreaterThan(0.8);
});

test('a sondagem continua de onde parou e recomeça depois de terminar', () => {
  const resposta = (quando: number) =>
    gravar(
      {
        tipo: 'exercicio-feito',
        exercicio: `x${quando}`,
        habilidades: ['garfo'],
        modo: 'sondagem',
        sondada: 'garfo',
        acertou: true,
        dicas: 0,
        ms: 1000,
        rating: 1000,
      },
      quando,
    );
  const abertas = [resposta(1), resposta(2)];
  expect(respostasEmAberto(abertas)).toHaveLength(2);
  const fim = gravar(
    { tipo: 'sondagem-terminada', motivo: 'descoberta', ...lerSondagem(1000, []) },
    3,
  );
  expect(respostasEmAberto([...abertas, fim, resposta(4)])).toHaveLength(1);
  expect(diasAteConferir(abertas, 5)).toBeNull();
  expect(diasAteConferir([fim], 3 + 27 * DIA)).toBe(1);
  expect(diasAteConferir([fim], 3 + 40 * DIA)).toBe(0);
  // Sozinha, não muda o mapa.
  expect(temaDaSemana([...abertas, fim], 10).estado).toBe('nao-sei');
});

test('pré-requisitos não formam ciclo', () => {
  for (const h of LISTA_DE_HABILIDADES) {
    const vistas = new Set<Habilidade>();
    for (let x: Habilidade | undefined = h; x; x = PRE_REQUISITOS[x]) {
      expect(vistas.has(x)).toBe(false);
      vistas.add(x);
    }
  }
});

test('o tema segue os erros das partidas, e a base vem antes', () => {
  const erra = (h: Habilidade) => [12, 11, 10, 9, 8].map((d) => analisada(d, [[h, false]]));
  for (const h of ['garfo', 'final-de-peoes', 'relogio', 'conferir-casa'] as const) {
    const tema = temaDaSemana(erra(h), AGORA);
    expect(tema.habilidade).toBe(h);
    expect(tema.motivos).toContainEqual({ tipo: 'custo', partidas: 5 });
  }
  const juntas = [12, 11, 10, 9, 8].map((d) =>
    analisada(d, [
      ['garfo', false],
      ['conferir-casa', false],
    ]),
  );
  expect(temaDaSemana(juntas, AGORA).habilidade).toBe('conferir-casa');
});

test('o tema não troca no meio da semana, só por escolha da pessoa', () => {
  const antes = [12, 11, 10, 9, 8].map((d) => analisada(d, [['garfo', false]]));
  // Terça e quarta: erros novos de outra coisa.
  const depois = [1.2, 1.1, 1, 0.4, 0.3, 0.2].map((d) => analisada(d, [['ver-ameaca', false]]));
  const todos = [...antes, ...depois];
  expect(temaDaSemana(todos, AGORA).habilidade).toBe('garfo');
  expect(temaDaSemana(todos, AGORA + 7 * DIA).habilidade).toBe('ver-ameaca');
  const troca = gravar({ tipo: 'tema-escolhido', habilidade: 'relogio' }, AGORA - 1000);
  const trocado = temaDaSemana([...todos, troca], AGORA);
  expect([trocado.habilidade, trocado.escolhido]).toEqual(['relogio', true]);
  expect(trocado.outros[0]?.habilidade).toBe('garfo');
  expect(temaDaSemana([...todos, troca], AGORA + 7 * DIA).escolhido).toBe(false);
});

test('sem partidas, vale o que a pessoa contou', () => {
  const conversa = (incomodos: ('finais' | 'tempo')[]) =>
    gravar({ tipo: 'conversa-inicial', respostas: { incomodos } }, AGORA - DIA);
  expect(temaDaSemana([conversa(['finais'])], AGORA).habilidade).toBe('final-de-peoes');
  expect(temaDaSemana([conversa(['tempo'])], AGORA).habilidade).toBe('relogio');
  expect(temaDaSemana([], AGORA).motivos).toEqual([]);
});

test('o que está firme não vira tema', () => {
  const provas: Prova[] = [30, 25, 20, 15, 10, 5].map((d) => ({
    habilidade: 'garfo',
    acertou: true,
    comAjuda: false,
    contexto: 'partida',
    fonte: `f${d}`,
    quando: AGORA - d * DIA,
  }));
  const mapa = montarMapa(provas, AGORA);
  const garfo = prioridades(mapa, AGORA, { incomodos: ['nao-vejo-taticas'] }).find(
    (p) => p.habilidade === 'garfo',
  );
  expect([garfo?.estado, garfo?.pontos]).toEqual(['firme', 0]);
});

test('a semana começa na segunda', () => {
  expect(new Date(comecoDaSemana(AGORA)).getDate()).toBe(21);
  expect(comecoDaSemana(new Date(2026, 11, 27, 23).getTime())).toBe(comecoDaSemana(AGORA));
});

test('o relatório conta o período e o que mudou nele', () => {
  const eventos = [
    ...[50, 48, 46, 44, 42].map((d) => analisada(d, [['garfo', false]])),
    ...[20, 16, 12, 8, 5, 3, 2, 1].map((d) => analisada(d, [['garfo', true]])),
  ];
  const { mudancas } = lerRelatorio(eventos, AGORA);
  expect(mudancas).toHaveLength(1);
  expect(mudancas[0]).toMatchObject({ habilidade: 'garfo', de: 'treinar' });
  expect(['oscila', 'indo-bem', 'firme']).toContain(mudancas[0]?.para);
});

/** Jogadores simulados: cada um com um nível geral e forças diferentes por habilidade. */
function historia(acaso: () => number, espalha: number): Prova[] {
  const geral = 0.4 + 0.6 * normal(acaso);
  const niveis = new Map(
    LISTA_DE_HABILIDADES.map((h) => [h, geral + espalha * normal(acaso)] as const),
  );
  return Array.from({ length: 25 }, (_, i) => i).flatMap((i) =>
    LISTA_DE_HABILIDADES.filter(() => acaso() < 0.4).map((habilidade): Prova => ({
      habilidade,
      acertou: acaso() < 1 / (1 + Math.exp(-(niveis.get(habilidade) as number))),
      comAjuda: false,
      contexto: 'partida',
      fonte: `s${i}`,
      quando: AGORA + i * 2 * DIA,
    })),
  );
}
test('com forças diferentes por habilidade, o mapa prevê melhor que um rating único', () => {
  const acaso = sorteio(3);
  const medir = (espalha: number) => {
    const m = Array.from({ length: 150 }, () => medirPrevisao(historia(acaso, espalha), 60));
    const soma = (k: 'mapa' | 'unico') => m.reduce((a, x) => a + x[k], 0) / m.length;
    return { mapa: soma('mapa'), unico: soma('unico') };
  };
  for (const espalha of [1, 1.5]) {
    const r = medir(espalha);
    expect(r.mapa, `forças espalhadas em ${espalha}`).toBeLessThan(r.unico * 0.95);
  }
  // Se todas as forças fossem iguais, separar custaria pouco.
  const iguais = medir(0);
  expect(iguais.mapa).toBeLessThan(iguais.unico * 1.05);
}, 60_000);
