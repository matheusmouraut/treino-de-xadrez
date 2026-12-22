import { corDe, lerChessCom, lerLichess, type PartidaDeFora } from '@xadrez/core';
import { banco, type Registro } from './banco.ts';

export const QUANTAS = 20;
export type Falha = 'nao-existe' | 'espere' | 'sem-rede' | 'recusou';
export class ErroDeImportacao extends Error {
  readonly falha: Falha;
  constructor(falha: Falha) {
    super(falha);
    this.falha = falha;
  }
}

async function pedir(url: string, aceita: string): Promise<Response> {
  let resposta: Response;
  try {
    // Sem cabeçalho de origem detalhada: o site não precisa saber de que página veio.
    resposta = await fetch(url, { headers: { Accept: aceita }, referrerPolicy: 'no-referrer' });
  } catch {
    throw new ErroDeImportacao(navigator.onLine ? 'recusou' : 'sem-rede');
  }
  if (resposta.ok) return resposta;
  throw new ErroDeImportacao(
    resposta.status === 404 ? 'nao-existe' : resposta.status === 429 ? 'espere' : 'recusou',
  );
}

export async function buscarNoLichess(nome: string): Promise<PartidaDeFora[]> {
  const filtro = new URLSearchParams({
    max: String(QUANTAS),
    finished: 'true',
    clocks: 'true',
    perfType: 'blitz,rapid,classical,correspondence',
  });
  const url = `https://lichess.org/api/games/user/${encodeURIComponent(nome)}?${filtro}`;
  return lerLichess(await (await pedir(url, 'application/x-ndjson')).text());
}

/** Um mês por vez, do mais novo ao mais velho, até juntar as partidas. */
export async function buscarNoChessCom(nome: string): Promise<PartidaDeFora[]> {
  const usuario = encodeURIComponent(nome.toLowerCase());
  const lista = await pedir(
    `https://api.chess.com/pub/player/${usuario}/games/archives`,
    'application/json',
  );
  const { archives } = (await lista.json()) as { archives: string[] };
  const partidas: PartidaDeFora[] = [];
  for (const mes of archives.slice(-6).reverse()) {
    partidas.push(...lerChessCom((await (await pedir(mes, 'application/json')).json()) as never));
    if (partidas.length >= QUANTAS) break;
  }
  return partidas.sort((a, b) => b.quando - a.quando).slice(0, QUANTAS);
}

/** Grava as que ainda não estão no aparelho. Não mexe na força, que é só contra os bots. */
export async function guardarPartidas(partidas: PartidaDeFora[], nome: string): Promise<number> {
  const registros = partidas.flatMap((p): Registro[] => {
    const cor = corDe(p, nome);
    if (!cor) return [];
    const rival = cor === 'white' ? 'black' : 'white';
    const quando = p.quando || Date.now();
    return [
      {
        id: p.id,
        personagem: '',
        rating: p.ratings[rival] ?? 0,
        cor,
        ritmo: p.ritmo,
        modo: 'seria',
        lances: p.lances,
        relogios: p.relogios,
        gastos: [],
        restante: null,
        voltados: 0,
        inicio: quando,
        atualizada: quando,
        fim: p.fim,
        fora: { site: p.site, rival: cor === 'white' ? p.pretas : p.brancas },
      },
    ];
  });
  return banco.transaction('rw', banco.partidas, async () => {
    const jaTem = await banco.partidas.bulkGet(registros.map((r) => r.id));
    const novas = registros.filter((_, i) => !jaTem[i]);
    await banco.partidas.bulkAdd(novas);
    return novas.length;
  });
}
