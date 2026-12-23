import { banco, type Registro } from '../dados/banco.ts';

/** As mesas de uma simultânea, na ordem. */
export async function grupoDe(grupo: string): Promise<Registro[]> {
  const mesas = await banco.partidas.filter((p) => p.simultanea?.grupo === grupo).toArray();
  return mesas.sort((a, b) => (a.simultanea?.mesa ?? 0) - (b.simultanea?.mesa ?? 0));
}

/** A próxima mesa aberta depois desta, dando a volta. Nulo quando só resta esta ou nenhuma. */
export function proximaMesa(mesas: readonly Registro[], atual: string): string | null {
  const i = mesas.findIndex((m) => m.id === atual);
  const volta = [...mesas.slice(i + 1), ...mesas.slice(0, Math.max(0, i))];
  return volta.find((m) => !m.fim)?.id ?? null;
}
