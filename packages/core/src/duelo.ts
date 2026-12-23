/** O rival simulado de um duelo de táticas: quando ele termina cada exercício, e se acerta. */
export type PassoDoRival = { ate: number; acertou: boolean };

/** Mesma curva do Elo: contra um exercício do próprio nível, metade das vezes. */
export const chanceDeAcertar = (rating: number, exercicio: number) =>
  1 / (1 + 10 ** ((exercicio - rating) / 400));

/**
 * Exercício difícil para o rival leva mais tempo e erra mais. Os tempos são escolha nossa: de 3 a
 * cerca de 20 segundos por exercício.
 */
export function simularRival(
  rating: number,
  exercicios: readonly (number | null)[],
  acaso: () => number = Math.random,
): PassoDoRival[] {
  let ate = 0;
  return exercicios.map((e) => {
    const chance = chanceDeAcertar(rating, e ?? rating);
    ate += 3000 + (1 - chance) * 12_000 + acaso() * 5000;
    return { ate, acertou: acaso() < chance };
  });
}

/** O placar do rival depois de `ms`. Ele para no terceiro erro, como a pessoa. */
export function placarDoRival(passos: readonly PassoDoRival[], ms: number, vidas = 3) {
  const placar = { certos: 0, erros: 0 };
  for (const p of passos) {
    if (p.ate > ms || placar.erros >= vidas) break;
    if (p.acertou) placar.certos++;
    else placar.erros++;
  }
  return placar;
}
