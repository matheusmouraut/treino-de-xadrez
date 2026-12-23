import { type Cor, type Sala } from '@xadrez/core';
import { banco } from '../dados/banco.ts';

/** Leva a partida terminada para o aparelho, para revisar. Não mexe na força contra os bots. */
export async function guardarSala(sala: Sala, cor: Cor) {
  // Sem um lance de cada lado não há o que rever.
  if (!sala.fim || sala.lances.length < 2) return;
  if (await banco.partidas.get(sala.id)) return;
  const agora = Date.now();
  await banco.partidas.put({
    id: sala.id,
    personagem: '',
    rating: 0,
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
    fora: { site: 'amigo', rival: sala.nomes[cor === 'white' ? 'black' : 'white'] ?? 'Sem nome' },
  });
}
