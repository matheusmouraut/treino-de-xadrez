type Resultado = 'ganho' | 'empate' | 'perdido';

/**
 * Resultado exato de uma posição com até sete peças, para quem tem a vez. Vem da tabela pública do
 * Lichess, que recebe só a posição. Sem internet ou sem resposta, devolve nulo.
 */
export async function resultadoExato(fen: string): Promise<Resultado | null> {
  try {
    const resposta = await fetch(
      `https://tablebase.lichess.ovh/standard?fen=${encodeURIComponent(fen)}`,
      { signal: AbortSignal.timeout(2500) },
    );
    if (!resposta.ok) return null;
    const { category } = (await resposta.json()) as { category?: string };
    if (category === 'win') return 'ganho';
    if (category === 'loss') return 'perdido';
    // Ganho que esbarra na regra dos 50 lances é empate no tabuleiro.
    return ['draw', 'cursed-win', 'blessed-loss'].includes(category ?? '') ? 'empate' : null;
  } catch {
    return null;
  }
}
