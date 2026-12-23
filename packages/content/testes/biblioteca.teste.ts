import { buscar, indexar, parecidas, Partida, posicaoDeFen } from '@xadrez/core';
import { describe, expect, test } from 'vitest';
import { abrirDaEstante, ESTANTE, LEITURAS, quadrosDo, trechosDoLivro } from '../src/index.ts';

const livro = await (abrirDaEstante('chess-fundamentals') as NonNullable<
  ReturnType<typeof abrirDaEstante>
>);

describe('Fundamentos do Xadrez', () => {
  test('todo lance da árvore é legal a partir do pai', () => {
    for (const { fen, nos } of livro.arvores) {
      const partidas = [Partida.nova(fen)];
      nos.forEach(([pai, uci, san], i) => {
        const de = partidas[pai + 1] as Partida;
        if (uci === '--') {
          const outra = de.posicao.clone();
          outra.turn = outra.turn === 'white' ? 'black' : 'white';
          outra.epSquare = undefined;
          partidas.push(Partida.daPosicao(outra));
          return;
        }
        const depois = de.jogar(uci);
        expect(depois.lances.at(-1)?.san, `${fen} nó ${i}`).toBe(san);
        partidas.push(depois);
      });
    }
  });

  test('cada marca do texto aponta para um lance que existe', () => {
    for (const b of livro.blocos) {
      if (b.t === 'diagrama') continue;
      for (const texto of [b.pt, b.en, b.nota ?? ''])
        for (const [, no] of texto.matchAll(/\[\[(\d+)/g))
          expect(livro.arvores[b.arvore ?? -1]?.nos[Number(no)], b.pt).toBeDefined();
    }
  });

  test('os 150 diagramas estão no lugar e são posições que o app abre', () => {
    const diagramas = livro.blocos.filter((b) => b.t === 'diagrama');
    expect(diagramas.map((d) => d.numero)).toEqual(Array.from({ length: 150 }, (_, i) => i + 1));
    // Três só mostram peões, sem rei.
    for (const d of diagramas) if (/K/.test(d.fen)) expect(() => posicaoDeFen(d.fen)).not.toThrow();
  });

  test('as seções cobrem o livro inteiro, sem buraco', () => {
    const secoes = ESTANTE[0]?.secoes ?? [];
    expect(secoes).toHaveLength(48);
    secoes.slice(1).forEach((s, i) => expect(s.de).toBe(secoes[i]?.ate));
    expect(secoes.at(-1)?.ate).toBe(livro.blocos.length);
  });

  test('toda leitura sugerida existe na estante', () => {
    for (const { livro: id, secao } of Object.values(LEITURAS)) {
      const obra = ESTANTE.find((e) => e.ficha.id === id);
      expect(
        obra?.secoes.some((s) => s.id === secao),
        `${id}/${secao}`,
      ).toBe(true);
    }
  });

  test('o quadro numera o lance como o livro', () => {
    const ramo = {
      fen: '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1',
      nos: [
        [-1, 'e2e4', 'e4'],
        [0, 'e8e7', 'Ke7'],
        [1, '--', '--'],
        [2, 'e7e6', 'Ke6'],
      ],
    } as const;
    const quadro = quadrosDo({ fen: ramo.fen, nos: ramo.nos.map(([a, b, c]) => [a, b, c]) });
    expect(quadro(3)).toMatchObject({ numero: '2...', san: 'Ke6', vez: 'white' });
    expect(quadro(0)).toMatchObject({ numero: '1.', vez: 'black' });
    expect(quadro(-1).san).toBeUndefined();
  });

  test('a tradução não tem travessão nem lance por traduzir', () => {
    for (const b of livro.blocos) {
      if (b.t === 'diagrama') continue;
      expect(b.pt).not.toMatch(/\u2014|§/);
    }
  });
});

/** Perguntas como uma pessoa escreve, e as seções que respondem. */
const PERGUNTAS: [string, string[]][] = [
  ['como dar mate com torre e rei', ['1']],
  ['mate com dois bispos', ['1']],
  ['como dar mate com cavalo e bispo', ['15']],
  ['dama contra torre', ['16']],
  ['o que é oposição', ['13']],
  ['como criar um peão passado', ['11']],
  ['qual peão vira dama primeiro', ['12']],
  ['bispo é melhor que cavalo?', ['14']],
  ['quando o cavalo é melhor que o bispo', ['14']],
  ['valor relativo das peças', ['14', '5']],
  ['por que controlar o centro', ['7', '6']],
  ['como começar a partida', ['6', '7']],
  ['desenvolver as peças na abertura', ['6', '7', '20']],
  ['armadilhas de abertura', ['8']],
  ['o que é iniciativa', ['20', '23']],
  ['quando ceder a iniciativa', ['23', '20']],
  ['ataque direto ao rei', ['21']],
  ['sacrifício do bispo em h7', ['18', '21', '4']],
  ['a ameaça é mais forte que a execução', ['22']],
  ['deixar uma peça do adversário fora de jogo', ['24']],
  ['finais de torre e peões', ['28', '29']],
  ['torres ativas no final', ['26', '29', '30', '28']],
  ['relaxar numa posição ganha', ['27', '26']],
  ['torre e bispo contra torre e cavalo', ['30', '14']],
  ['o que é um buraco', ['31', '33']],
  ['peão atrasado', ['31', '32']],
  ['peões isolados e passados', ['31', '11']],
  ['cavalo em posto forte que não pode ser expulso', ['33', '31', '24']],
  ['ataque com cavalos', ['18']],
  ['ganhar um peão basta para ganhar a partida', ['19', '3', '9', '2']],
  // Feitas depois do ajuste, para medir de fora. Só metade passava antes de a regra melhorar.
  ['mate de rei e dama contra rei', ['1']],
  ['como usar o rei no final', ['2', '3', '13', '10', '15']],
  ['quem tem a iniciativa leva vantagem?', ['20']],
  ['por que não mover muitos peões na abertura', ['7', '6', '8']],
  ['a dama vale quanto em relação às torres', ['5']],
  ['atacar os dois lados do tabuleiro', ['26', '19']],
  ['cavalo contra bispo com peões dos dois lados', ['14', '30']],
  ['ganhar com um peão a mais no final', ['2', '3', '9', '28']],
  ['Ruy Lopez para as pretas', ['32', '6', 'p5', 'p7', 'p11', 'p13']],
  ['ganhar a oposição à distância', ['13']],
  ['não se acomodar quando a posição parece empatada', ['27', '29']],
];

describe('busca na biblioteca', () => {
  const trechos = trechosDoLivro(livro, 'chess-fundamentals');
  const indice = indexar(trechos);
  const onde = new Map(trechos.map((t) => [t.id, t.secao]));

  test('há pelo menos 30 perguntas', () => expect(PERGUNTAS.length).toBeGreaterThanOrEqual(30));
  test.each(PERGUNTAS)('%s', (pergunta, secoes) => {
    const achadas = buscar(indice, pergunta, 3).map((a) => onde.get(a.id));
    expect(
      achadas.some((s) => secoes.includes(s ?? '')),
      achadas.join(', '),
    ).toBe(true);
  });
  test.each([
    'receita de bolo de cenoura',
    'preço do dólar hoje',
    'qual a capital da França',
    'final da copa do mundo de futebol',
  ])('sem trecho que sustente, não devolve nada: %s', (pergunta) =>
    expect(buscar(indice, pergunta)).toEqual([]),
  );
  test('acha posição pela estrutura de peões', () => {
    const lista = livro.blocos.flatMap((b) =>
      b.t === 'diagrama' && /K/.test(b.fen) ? [{ id: String(b.numero), fen: b.fen }] : [],
    );
    const alvo = lista.find((p) => p.id === '47')?.fen as string;
    expect(parecidas(alvo, lista)[0]).toEqual({ id: '47', nota: 1 });
  });
});
