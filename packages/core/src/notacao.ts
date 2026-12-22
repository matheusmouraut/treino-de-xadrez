const PECAS: Record<string, string> = { K: 'R', Q: 'D', R: 'T', N: 'C', B: 'B' };

/** Converte um lance em SAN internacional (Nf3) para a notação em português (Cf3). */
export function paraPortugues(san: string): string {
  return san.replace(/[KQRBN]/g, (letra) => PECAS[letra] ?? letra);
}
