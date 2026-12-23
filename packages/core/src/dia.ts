/** Exercício do dia: o calendário escolhe, sem servidor. Todo aparelho chega à mesma posição. */

/** De domingo a sábado. Segunda é fácil e domingo é o mais difícil. */
const FAIXAS = [2000, 800, 1000, 1200, 1400, 1600, 1800] as const;
/** Primo: anda pelo arquivo inteiro antes de repetir. */
const PASSO = 1009;

/** "2026-12-23", no fuso do aparelho. */
export function dataLocal(ms: number): string {
  const d = new Date(ms);
  const dois = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
}

/** Faixa de rating e posição na faixa. Nulo quando a data não existe. */
export function exercicioDoDia(
  data: string,
): { faixa: number; indice: (total: number) => number } | null {
  if (!/^\d{4}-\d\d-\d\d$/.test(data)) return null;
  const ms = Date.parse(`${data}T00:00:00Z`);
  if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== data) return null;
  const dia = ms / 86_400_000;
  // 1/1/1970 foi quinta: com mais três, a semana começa na segunda.
  const semana = Math.floor((dia + 3) / 7);
  return {
    faixa: FAIXAS[new Date(ms).getUTCDay()] as number,
    indice: (total) => (semana * PASSO) % total,
  };
}

/** As últimas datas, da mais nova à mais velha, começando por hoje. */
export function ultimasDatas(agora: number, quantas: number): string[] {
  const d = new Date(agora);
  return Array.from({ length: quantas }, (_, i) =>
    dataLocal(new Date(d.getFullYear(), d.getMonth(), d.getDate() - i, 12).getTime()),
  );
}
