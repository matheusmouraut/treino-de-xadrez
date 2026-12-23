/** Treino de visão: casas, cores e saltos do cavalo. Só contas, sem partida. */

const COLUNAS = 'abcdefgh';
export const CASAS: readonly string[] = Array.from(
  { length: 64 },
  (_, i) => `${COLUNAS[i % 8]}${Math.floor(i / 8) + 1}`,
);

/** a1 é escura. */
export const corDaCasa = (casa: string): 'clara' | 'escura' =>
  (COLUNAS.indexOf(casa.charAt(0)) + Number(casa.charAt(1))) % 2 ? 'escura' : 'clara';

export function saltosDoCavalo(casa: string): string[] {
  const c = COLUNAS.indexOf(casa.charAt(0));
  const f = Number(casa.charAt(1));
  return (
    [
      [1, 2],
      [2, 1],
      [2, -1],
      [1, -2],
      [-1, -2],
      [-2, -1],
      [-2, 1],
      [-1, 2],
    ] as const
  ).flatMap(([x, y]) => {
    const coluna = COLUNAS[c + x];
    return coluna && f + y >= 1 && f + y <= 8 ? [`${coluna}${f + y}`] : [];
  });
}

/** Menor número de lances de cavalo entre duas casas. No tabuleiro vazio, nunca passa de seis. */
export function distanciaDoCavalo(de: string, para: string): number {
  let borda = [de];
  const vistas = new Set(borda);
  for (let passos = 0; borda.length; passos++) {
    if (borda.includes(para)) return passos;
    borda = borda.flatMap(saltosDoCavalo).filter((c) => {
      if (vistas.has(c)) return false;
      vistas.add(c);
      return true;
    });
  }
  return Infinity;
}
