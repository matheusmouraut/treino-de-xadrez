import type { Cor, Sala, Site } from '@xadrez/core';
import { banco } from '../dados/banco.ts';

/** Como a partida fica no aparelho. */
export type Registro = { id: string; site: Site; rating: number };

/** Leva a partida terminada para o aparelho, para revisar. Não mexe na força contra os bots. */
export async function guardarSala(sala: Sala, cor: Cor, { id, site, rating }: Registro) {
  // Sem um lance de cada lado não há o que rever.
  if (!sala.fim || sala.lances.length < 2) return;
  if (await banco.partidas.get(id)) return;
  const agora = Date.now();
  await banco.partidas.put({
    id,
    personagem: '',
    rating,
    cor,
    ritmo: sala.ritmo,
    modo: 'seria',
    lances: sala.lances,
    relogios: [],
    gastos: [],
    restante: sala.restante,
    voltados: 0,
    inicio: agora,
    atualizada: agora,
    fim: sala.fim,
    fora: { site, rival: sala.nomes[cor === 'white' ? 'black' : 'white'] ?? 'Sem nome' },
  });
}
