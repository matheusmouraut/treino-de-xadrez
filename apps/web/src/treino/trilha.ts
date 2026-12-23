import { FINAIS, PARTIDAS, type PassoDeTrilha, TEORIA, TRILHAS } from '@xadrez/content';
import {
  comecoDaSemana,
  type Cor,
  type EventoGravado,
  FEN_INICIAL,
  type Habilidade,
  Partida,
  TEMAS,
} from '@xadrez/core';
import { idDoMomento } from '../licao/montar.ts';
import { POR_SESSAO } from './dados.ts';

export type PassoPronto = {
  tipo: PassoDeTrilha['tipo'];
  nome: string;
  porque: string;
  minutos: number;
  href: string;
  feito: boolean;
  fen: string;
  cor: Cor;
};

/**
 * Os passos da trilha com o que já foi feito. Aula, final e partida contam para sempre. Treino e
 * jogo contam na semana, porque são prática.
 */
export function passosDaTrilha(
  habilidade: Habilidade,
  eventos: readonly EventoGravado[],
  agora: number,
): PassoPronto[] {
  const segunda = comecoDaSemana(agora);
  const aulas = new Set(eventos.flatMap((e) => (e.tipo === 'aula-feita' ? [e.aula] : [])));
  const feitos = eventos.flatMap((e) => (e.tipo === 'exercicio-feito' ? [e] : []));
  return TRILHAS[habilidade].passos.flatMap((p): PassoPronto[] => {
    const nada = { fen: FEN_INICIAL, cor: 'white' as const };
    if (p.tipo === 'teoria') {
      const aula = TEORIA.find((a) => a.id === p.id);
      if (!aula) return [];
      return [
        {
          tipo: p.tipo,
          nome: aula.nome,
          porque: aula.resumo,
          minutos: 4,
          href: `#/licao/teoria/${p.id}`,
          feito: aulas.has(p.id),
          fen: aula.passos[0]?.fen ?? FEN_INICIAL,
          cor: aula.cor,
        },
      ];
    }
    if (p.tipo === 'final') {
      const final = FINAIS.find((f) => f.id === p.id);
      if (!final) return [];
      return [
        {
          tipo: p.tipo,
          nome: `Final: ${final.nome.toLowerCase()}`,
          porque: 'Veja como se faz e depois jogue contra o Stockfish.',
          minutos: 6,
          href: `#/licao/final/${p.id}`,
          feito: feitos.some((e) => e.exercicio === `final-${p.id}` && e.acertou),
          fen: final.fen,
          cor: final.cor,
        },
      ];
    }
    if (p.tipo === 'partida') {
      const partida = PARTIDAS.find((x) => x.id === p.id);
      if (!partida) return [];
      return [
        {
          tipo: p.tipo,
          nome: partida.nome,
          porque: `${partida.brancas} contra ${partida.pretas}, ${partida.quando}. Ache os lances que decidiram.`,
          minutos: 10,
          href: `#/licao/partida/${p.id}`,
          feito: partida.momentos.every((_, n) => aulas.has(idDoMomento(p.id, n))),
          fen: partida.lances
            .split(' ')
            .slice(0, partida.momentos[0]?.em)
            .reduce((q, san) => q.jogarSan(san), Partida.nova()).fen,
          cor: partida.cor,
        },
      ];
    }
    if (p.tipo === 'treino') {
      const daSemana = feitos.filter(
        (e) =>
          e.quando >= segunda &&
          (e.modo === 'tema' || e.modo === 'misto') &&
          e.habilidades.includes(p.id),
      ).length;
      return [
        {
          tipo: p.tipo,
          nome: `Treinar: ${(TEMAS[p.id] ?? '').toLowerCase()}`,
          porque: daSemana
            ? `${Math.min(daSemana, POR_SESSAO)} de ${POR_SESSAO} nesta semana.`
            : 'Dez posições no seu nível, com exemplo se precisar.',
          minutos: 8,
          href: `#/treinar/${p.id}`,
          feito: daSemana >= POR_SESSAO,
          ...nada,
        },
      ];
    }
    return [
      {
        tipo: p.tipo,
        nome: 'Usar em uma partida',
        porque: p.dica,
        minutos: 15,
        href: '#/jogar',
        feito: eventos.some((e) => e.tipo === 'partida-terminada' && e.quando >= segunda),
        ...nada,
      },
    ];
  });
}
