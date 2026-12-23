import { abrirEstilos, lanceDoMestre, linhasDe, type Personagem } from '@xadrez/content';
import {
  type Acaso,
  FEN_INICIAL,
  faseDe,
  lanceDoRepertorio,
  type LanceProvavel,
  type Motor,
  motorPara,
  NEUTRO,
  type Partida,
  roquesDe960,
  sortearLance,
} from '@xadrez/core';
import type { Maia } from './maia.ts';
import type { Stockfish } from './stockfish.ts';

export type Motores = { maia: () => Promise<Maia>; stockfish: () => Promise<Stockfish> };

export type Decisao = {
  uci: string;
  /** Pontos que o bot espera fazer, de 0 a 1. Usado para responder a oferta de empate. */
  esperado: number;
  doRepertorio: boolean;
  /** Vazio quando quem jogou foi o Stockfish ou o repertório. */
  provaveis: LanceProvavel[];
};

/** Chance de rocar por lance, no Chess960, enquanto o roque for bom. */
const CHANCE_DE_ROCAR = 0.25;
/** Pontos esperados, de 0 a 1, que o roque pode custar e ainda valer. */
const FOLGA_DO_ROQUE = 0.03;

/**
 * O Maia aprendeu com partidas comuns e não dá nota ao roque do Chess960. Ele sabe avaliar a
 * posição depois do roque: se ela não piora, o roque entra na lista com uma chance fixa.
 */
async function comRoqueDe960(
  maia: Maia,
  partida: Partida,
  rating: number,
  previstos: LanceProvavel[],
  esperado: number,
): Promise<LanceProvavel[]> {
  let melhor: { uci: string; vale: number } | null = null;
  for (const uci of roquesDe960(partida)) {
    const depois = partida.jogar(uci);
    if (depois.fim()) continue;
    const vale = 1 - (await maia.prever(depois, rating, rating)).esperado;
    if (vale >= esperado - FOLGA_DO_ROQUE && vale > (melhor?.vale ?? 0)) melhor = { uci, vale };
  }
  if (!melhor) return previstos;
  const { uci } = melhor;
  return previstos
    .map((l) => ({ ...l, p: l.uci === uci ? CHANCE_DE_ROCAR : l.p * (1 - CHANCE_DE_ROCAR) }))
    .sort((a, b) => b.p - a.p);
}

/** O lance do bot. É a mesma função no app e no torneio de calibração. */
export async function decidirLance(pedido: {
  partida: Partida;
  rating: number;
  personagem: Personagem | null;
  motores: Motores;
  acaso: Acaso;
  /** Só a calibração usa: testa uma configuração fora da tabela. */
  motor?: Motor;
}): Promise<Decisao> {
  const { partida, rating, personagem, motores, acaso } = pedido;
  if (personagem && partida.fenInicial === FEN_INICIAL) {
    const lado = partida.vez === 'white' ? 'brancas' : 'pretas';
    const feitos = partida.lances.map((l) => l.uci);
    // Mestre medido joga pela frequência das partidas dele. Sem os dados, usa o repertório comum.
    const medido = personagem.retrato
      ? await abrirEstilos().then(
          (e) => e.mestres[personagem.id],
          () => undefined,
        )
      : undefined;
    const real = medido && lanceDoMestre(medido.aberturas[lado], feitos, acaso);
    if (real) return { uci: real, esperado: 0.5, doRepertorio: true, provaveis: [] };
    const linhas = linhasDe(personagem[lado]);
    const uci = lanceDoRepertorio(feitos, linhas, acaso);
    if (uci) return { uci, esperado: 0.5, doRepertorio: true, provaveis: [] };
  }
  const ajuste = personagem?.fases?.[faseDe(partida.posicao)] ?? 0;
  const motor = pedido.motor ?? motorPara(rating, ajuste);
  if (motor.tipo === 'stockfish') {
    const resposta = await (
      await motores.stockfish()
    ).escolher({
      fenInicial: partida.fenInicial,
      lances: partida.lances.map((l) => l.uci),
      elo: motor.elo,
      profundidade: motor.profundidade,
    });
    return {
      uci: resposta.lance,
      esperado: resposta.esperado,
      doRepertorio: false,
      provaveis: [],
    };
  }
  const maia = await motores.maia();
  const { lances: previstos, esperado } = await maia.prever(partida, motor.rating, motor.rating);
  const lances = await comRoqueDe960(maia, partida, motor.rating, previstos, esperado);
  const uci = sortearLance(partida.posicao, lances, {
    temperatura: motor.temperatura,
    estilo: personagem?.estilo ?? NEUTRO,
    acaso,
  });
  return { uci, esperado, doRepertorio: false, provaveis: lances };
}
