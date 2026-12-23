import type { Color } from 'chessops/types';
import type { Habito } from './comentario.ts';
import type { Habilidade, Prova } from './mapa.ts';
import type { Fim } from './partida.ts';
import type { Ritmo } from './relogio.ts';
import type { Sondada, Sondagem } from './sondagem.ts';

export type Objetivo = 'base' | 'evoluir' | 'competir' | 'diversao';
export type Experiencia = 'comecando' | 'as-vezes' | 'online' | 'clube';
export type Incomodo =
  'entrego-pecas' | 'nao-vejo-taticas' | 'sem-plano' | 'aberturas' | 'finais' | 'tempo' | 'nao-sei';

/** Tudo é opcional: a pessoa pode pular qualquer pergunta. */
export type Respostas = {
  objetivo?: Objetivo;
  minutosPorDia?: 15 | 30 | 60;
  experiencia?: Experiencia;
  incomodos?: Incomodo[];
  ratingDeFora?: { onde: 'chess.com' | 'lichess' | 'fide'; valor: number };
};

/**
 * Registro só de acréscimo. A Fase 2 lê estes eventos como prova do que a pessoa sabe. Nenhum
 * deles, sozinho, muda o mapa de habilidades.
 */
export type Evento =
  | { tipo: 'conversa-inicial'; respostas: Respostas }
  | {
      tipo: 'partida-terminada';
      partidaId: string;
      cor: Color;
      ritmo: Ritmo | null;
      modo: 'seria' | 'livre' | 'professor';
      adversario: { personagem: string; rating: number };
      fim: Fim;
      lances: number;
      lancesVoltados: number;
      dicas?: number;
      /** Começou de uma posição montada ou sorteada. */
      outraPosicao?: boolean;
    }
  | {
      tipo: 'momento-revisto';
      partidaId: string;
      /** Meio-lance da partida. */
      lance: number;
      habito: Habito | null;
      habilidade?: Habilidade | null;
      acertou: boolean;
      tentativas: number;
      dicas: number;
    }
  | {
      tipo: 'exercicio-feito';
      exercicio: string;
      /** Habilidades que o exercício pede. */
      habilidades: Habilidade[];
      modo:
        | 'misto'
        | 'tema'
        | 'revisao'
        | 'abertura'
        | 'erros'
        | 'final'
        | 'corrida'
        | 'ciclo'
        | 'dia'
        | 'sondagem';
      /** A habilidade que a posição da sondagem testava. */
      sondada?: Sondada;
      acertou: boolean;
      dicas: number;
      ms: number;
      rating: number | null;
    }
  | {
      tipo: 'corrida-terminada';
      /** Os três últimos são treinos de visão. */
      modo: 'corrida' | 'sobrevivencia' | 'casas' | 'cores' | 'cavalo';
      certos: number;
      erros: number;
    }
  | {
      tipo: 'duelo-terminado';
      rival: { personagem: string; rating: number };
      certos: number;
      erros: number;
      certosDoRival: number;
    }
  | ({ tipo: 'sondagem-terminada'; motivo: 'descoberta' | 'conferencia' } & Sondagem)
  /** A pessoa trocou o tema da semana. */
  | { tipo: 'tema-escolhido'; habilidade: Habilidade }
  /** Respondeu à pergunta do fim de uma aula de teoria. Não entra no mapa. */
  | { tipo: 'aula-feita'; aula: string; acertou: boolean }
  /** Jogou uma partida pelo lado do mestre. Não entra no mapa: o lance dele não é o único bom. */
  | {
      tipo: 'adivinhe-terminado';
      partida: string;
      pontos: number;
      de: number;
      iguais: number;
      lances: number;
    }
  /** Gravado uma vez por partida, na primeira revisão. */
  | { tipo: 'partida-analisada'; partidaId: string; provas: Prova[] };

export type EventoGravado = Evento & { id: string; versao: 1 | 2; quando: number };

/**
 * Ponto de partida para escolher o primeiro adversário. É palpite, por isso o desvio é o maior
 * possível, ou quase, quando a pessoa informa um rating de fora.
 */
export function palpiteInicial(respostas: Respostas): { rating: number; desvio: number } {
  if (respostas.ratingDeFora) {
    return { rating: Math.min(2800, Math.max(400, respostas.ratingDeFora.valor)), desvio: 250 };
  }
  const porExperiencia: Record<Experiencia, number> = {
    comecando: 500,
    'as-vezes': 800,
    online: 1100,
    clube: 1500,
  };
  return { rating: porExperiencia[respostas.experiencia ?? 'as-vezes'], desvio: 350 };
}
