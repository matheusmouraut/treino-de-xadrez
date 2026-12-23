import { personagensPara } from '@xadrez/content';
import { categoria, type Cor, FEN_INICIAL, type Partida } from '@xadrez/core';
import { forcaEm, salvarPartida } from '../dados/banco.ts';
import { irPara } from '../rotas.ts';
import { novoRegistro } from './controle.ts';

/** Continua a partida contra um bot da força da pessoa, em partida livre. */
export async function jogarDaqui(partida: Partida, cor: Cor) {
  const forca = await forcaEm(categoria(null));
  const rating = Math.min(2800, Math.max(400, Math.round(forca.rating / 100) * 100));
  // Mestre com força de iniciante estranha aqui: o convite é para um rival do nível.
  const daForca = personagensPara(rating);
  const personagem = daForca.find((p) => !p.quem) ?? daForca[0];
  if (!personagem) return;
  const registro = {
    ...novoRegistro({
      personagem: personagem.id,
      rating,
      cor,
      ritmo: null,
      modo: 'livre',
      ...(partida.fenInicial !== FEN_INICIAL && { inicial: partida.fenInicial }),
    }),
    lances: partida.ucis,
    gastos: partida.ucis.map(() => 0),
  };
  await salvarPartida(registro);
  irPara(`partida/${registro.id}`);
}
