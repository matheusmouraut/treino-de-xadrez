import { type Medidas, Partida, TRACOS } from '@xadrez/core';
import { describe, expect, test } from 'vitest';
import {
  abrirDaEstante,
  abrirEstilos,
  encontrarEstilo,
  ESTANTE,
  lanceDoMestre,
  lancesDaComentada,
  lancesDoLivro,
  marcasDe,
  MESTRES,
  NAO_SE_DISTINGUEM,
  partidasParaAdivinhar,
} from '../src/index.ts';

const estilos = await abrirEstilos();
const livro = await abrirDaEstante('chess-fundamentals');
const jogos = partidasParaAdivinhar(ESTANTE[0]?.secoes ?? []);

describe('estilo medido', () => {
  test('todo mestre do app tem medida, menos Vera Menchik', () => {
    const sem = MESTRES.filter((m) => !estilos.mestres[m.id]).map((m) => m.id);
    expect(sem).toEqual(['menchik']);
    for (const m of Object.values(estilos.mestres)) {
      expect(m.partidas).toBeGreaterThan(150);
      expect(m.cores.brancas + m.cores.pretas).toBe(m.partidas);
    }
  });

  test('toda continuação guardada é legal, e o arquivo não tem partida inteira', () => {
    for (const { aberturas } of Object.values(estilos.mestres)) {
      for (const [lances, vezes] of [...aberturas.brancas, ...aberturas.pretas]) {
        const ucis = lances.split(' ');
        expect(ucis.length).toBeLessThanOrEqual(12);
        expect(vezes).toBeGreaterThanOrEqual(4);
        expect(() => Partida.deLances(ucis)).not.toThrow();
      }
    }
  });

  test('o lance do livro respeita a frequência e acaba quando a partida sai dele', () => {
    const linhas: [string, number][] = [
      ['e2e4 e7e5', 9],
      ['d2d4', 1],
    ];
    expect(lanceDoMestre(linhas, [], () => 0.5)).toBe('e2e4');
    expect(lanceDoMestre(linhas, [], () => 0.95)).toBe('d2d4');
    expect(lanceDoMestre(linhas, ['e2e4'], () => 0.5)).toBe('e7e5');
    expect(lanceDoMestre(linhas, ['e2e4', 'e7e5'], () => 0.5)).toBeNull();
    // "a2a3" não pode casar com o começo de outro lance.
    expect(lanceDoMestre([['e7e8q d1d2', 5]], ['e7e8'], () => 0)).toBeNull();
  });
});

describe('encontre seu estilo', () => {
  const media = (faixa: number): Medidas => {
    const perfil = estilos.amadores.find((a) => a.de === faixa)?.perfil;
    return Object.fromEntries(TRACOS.map((t) => [t, perfil?.[t].media ?? 0])) as Medidas;
  };
  const muitas = (m: Medidas, n = 40) => Array.from({ length: n }, () => m);

  test('com menos de 20 partidas não responde', () => {
    expect(encontrarEstilo(muitas(media(1200), 19), 1300, estilos)).toBeNull();
  });

  test('quem joga como a média da faixa não recebe mestre nenhum', () => {
    const e = encontrarEstilo(muitas(media(1200)), 1300, estilos);
    expect(e).toMatchObject({ faixa: 1200, marcas: [], parecidos: [] });
  });

  test('a sugestão traz o que há em comum, e só mestre que passou na conferência', () => {
    const m = media(1200);
    const e = encontrarEstilo(
      muitas({ ...m, trocas: (m.trocas ?? 0) + 1.5, damas: 0.8 }),
      1300,
      estilos,
    );
    expect(e?.parecidos[0]?.id).toBe('capablanca');
    for (const p of e?.parecidos ?? []) {
      expect(p.emComum.length).toBeGreaterThan(0);
      expect(NAO_SE_DISTINGUEM.has(p.id)).toBe(false);
    }
  });

  test('marca é só o que passa do acaso', () => {
    const morphy = estilos.mestres.morphy;
    if (!morphy) throw new Error('sem medida');
    expect(marcasDe(morphy.perfil, estilos.base).map((m) => m.traco)).toContain('entrega');
    expect(marcasDe(estilos.base, estilos.base)).toEqual([]);
  });
});

describe('adivinhe o lance', () => {
  test('são 21 partidas, cada uma com fonte', () => {
    expect(jogos).toHaveLength(21);
    for (const j of jogos) expect(j.fonte).toMatch(/^(https:|#\/biblioteca\/livro\/)/);
  });

  test.each(jogos.map((j) => [j.id, j] as const))('%s: lances legais e notas no lugar', (id, j) => {
    const lido = id.startsWith('livro-')
      ? livro && lancesDoLivro(livro, id.slice('livro-'.length))
      : lancesDaComentada(id);
    if (!lido) throw new Error('sem lances');
    const partida = lido.sans.reduce((p, san) => p.jogarSan(san), Partida.nova());
    expect(partida.lances.length).toBeGreaterThanOrEqual(25);
    expect(j.cor === 'white' ? j.brancas : j.pretas).toContain(j.heroi.split(' ').at(-1));
    for (const [em, nota] of Object.entries(lido.notas)) {
      expect(Number(em)).toBeLessThan(partida.lances.length);
      expect(nota).not.toMatch(/\[\[|\]\]|undefined/);
    }
  });
});
