import { LISTA_DE_HABILIDADES, TEMAS } from '@xadrez/core';
import { expect, test } from 'vitest';
import { FINAIS, PARTIDAS, TEORIA, TRILHAS } from '../src/index.ts';

test('toda habilidade tem trilha, e todo passo existe no app', () => {
  const ids = {
    teoria: new Set(TEORIA.map((a) => a.id)),
    final: new Set(FINAIS.map((f) => f.id)),
    partida: new Set(PARTIDAS.map((p) => p.id)),
    treino: new Set(Object.keys(TEMAS)),
  };
  for (const h of LISTA_DE_HABILIDADES) {
    const { ideia, passos } = TRILHAS[h];
    expect(ideia, h).not.toMatch(/—|–/);
    expect(passos.length, h).toBeGreaterThanOrEqual(3);
    // Entender não basta: toda trilha termina usando.
    expect(['jogo', 'treino'], h).toContain(passos.at(-1)?.tipo);
    for (const p of passos) {
      if (p.tipo !== 'jogo') expect(ids[p.tipo].has(p.id), `${h}: ${p.id}`).toBe(true);
    }
  }
});
