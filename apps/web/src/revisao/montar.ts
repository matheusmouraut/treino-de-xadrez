import { type AberturaDaPartida, type LivroDeNomes, reconhecerAbertura } from '@xadrez/content';
import {
  analisarPartida,
  type Avaliacao,
  comentarLance,
  type Comentario,
  type Cor,
  ehRetomada,
  instruir,
  type Instrucao,
  type LanceAnalisado,
  type Licao,
  licaoPrincipal,
  momentosDecisivos,
  type Partida,
  precisao,
} from '@xadrez/core';
import { notaDaAbertura } from './notas.ts';

export type Revisao = {
  lances: { lance: LanceAnalisado; comentario: Comentario | null; instrucao: Instrucao }[];
  abertura: AberturaDaPartida;
  precisoes: Record<Cor, number | null>;
  momentos: number[];
  licao: Licao | null;
};

export function montarRevisao(
  partida: Partida,
  avaliacoes: readonly Avaliacao[],
  cor: Cor,
  livro: LivroDeNomes,
): Revisao {
  const abertura = reconhecerAbertura(partida, livro);
  const analisados = analisarPartida(partida, avaliacoes, abertura.naTeoria);
  const lances = analisados.map((lance, i) => {
    const melhor = avaliacoes[i]?.[0]?.lances ?? [];
    const resposta = avaliacoes[i + 1]?.[0]?.lances ?? [];
    return {
      lance,
      comentario: comentarLance({
        antes: partida.posicoes[i] as Partida['posicao'],
        lance,
        melhor,
        resposta,
        retoma: ehRetomada(partida, i),
      }),
      instrucao: instruir({
        antes: partida.ate(i),
        lance,
        melhor,
        resposta,
        nota: notaDaAbertura(partida, i),
      }),
    };
  });
  return {
    lances,
    abertura,
    precisoes: { white: precisao(analisados, 'white'), black: precisao(analisados, 'black') },
    momentos: momentosDecisivos(analisados, cor),
    licao: licaoPrincipal(lances.filter((l) => l.lance.cor === cor)),
  };
}
