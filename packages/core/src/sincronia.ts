/** O que sobe para a conta. Análises se refazem, e os arquivos da pessoa ficam no aparelho dela. */
export const TABELAS_DA_CONTA = {
  partidas: 'id',
  eventos: 'id',
  forcas: 'categoria',
  perfil: 'chave',
  cartoes: 'id',
  ciclos: 'id',
  repertorio: 'abertura',
  linhas: 'id',
  tatica: 'id',
  leituras: 'livro',
  marcas: 'id',
} as const;
export type TabelaDaConta = keyof typeof TABELAS_DA_CONTA;
export type Dados = Record<string, unknown>;

/** Texto igual para conteúdo igual, em qualquer ordem de campos: o servidor não guarda a ordem. */
export function textoFixo(valor: unknown): string {
  if (Array.isArray(valor)) return `[${valor.map((v) => textoFixo(v ?? null)).join()}]`;
  if (valor && typeof valor === 'object') {
    const campos = Object.entries(valor)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1));
    return `{${campos.map(([k, v]) => `${JSON.stringify(k)}:${textoFixo(v)}`).join()}}`;
  }
  return JSON.stringify(valor ?? null);
}

const numero = (d: Dados, campo: string) => (typeof d[campo] === 'number' ? d[campo] : 0);

/** Quanto o registro andou. Entre duas versões, fica a que andou mais. */
function andou(tabela: TabelaDaConta, d: Dados): number[] {
  switch (tabela) {
    case 'partidas':
      // Partida terminada nunca volta a ficar aberta.
      return [d.fim ? 1 : 0, numero(d, 'atualizada')];
    case 'cartoes':
      return [numero((d.memoria ?? {}) as Dados, 'visto')];
    case 'forcas':
    case 'tatica':
      return [numero(d, 'partidas')];
    case 'perfil':
      return [numero(d, 'respondido')];
    case 'ciclos':
      return [d.encerrado ? 1 : 0, textoFixo(d.voltas).length];
    case 'eventos':
      return [numero(d, 'versao'), numero(d, 'quando')];
    default:
      return [numero(d, 'quando') || numero(d, 'criada')];
  }
}

/**
 * Os dois lados mudaram o mesmo registro desde a última conversa. Nulo é apagado: entre apagar em
 * um aparelho e mexer em outro, fica o que foi mexido.
 */
export function juntar(tabela: TabelaDaConta, meu: Dados | null, dela: Dados | null): Dados | null {
  if (!meu || !dela) return meu ?? dela;
  const [a, b] = [andou(tabela, meu), andou(tabela, dela)];
  const i = a.findIndex((n, k) => n !== b[k]);
  const fica = i >= 0 && (a[i] ?? 0) > (b[i] ?? 0) ? meu : dela;
  if (tabela !== 'leituras') return fica;
  // Seção lida em qualquer aparelho está lida.
  const lidas = [...((dela.lidas as string[]) ?? []), ...((meu.lidas as string[]) ?? [])];
  return { ...fica, lidas: [...new Set(lidas)] };
}
