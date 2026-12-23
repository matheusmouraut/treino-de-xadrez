import type { EventoGravado } from './eventos.ts';
import {
  type Estado,
  type Habilidade,
  montarMapa,
  prever,
  type Prova,
  provasDosEventos,
} from './mapa.ts';
import { sequencia } from './conquistas.ts';

const DIA = 86_400_000;
const media = (v: readonly number[]) => v.reduce((a, b) => a + b, 0) / v.length;

export type Previsao = { total: number; mapa: number; unico: number };
/** Previsões para valer a pena mostrar. */
export const PREVISOES_MINIMAS = 20;

/**
 * O mapa prevê melhor que um rating único? Antes de cada prova, os dois dizem a chance de acerto,
 * só com o que veio antes. O número é o erro quadrático médio: menor é melhor.
 */
export function medirPrevisao(provas: readonly Prova[], quantas = 80): Previsao {
  const emOrdem = provas
    .filter((p) => p.contexto !== 'revisao')
    .sort((a, b) => a.quando - b.quando);
  const comeco = Math.max(1, emOrdem.length - quantas);
  const erros = emOrdem.slice(comeco).flatMap((p) => {
    // Provas da mesma fonte saem juntas: uma não pode ajudar a prever a outra.
    const antes = emOrdem.filter((q) => q.quando < p.quando && q.fonte !== p.fonte);
    if (!antes.length) return [];
    const real = p.acertou ? 1 : 0;
    const { mapa, unico } = prever(antes, p.habilidade, p.quando);
    return [{ mapa: (mapa - real) ** 2, unico: (unico - real) ** 2 }];
  });
  if (!erros.length) return { total: 0, mapa: 0, unico: 0 };
  return {
    total: erros.length,
    mapa: media(erros.map((e) => e.mapa)),
    unico: media(erros.map((e) => e.unico)),
  };
}

export type Mudanca = { habilidade: Habilidade; de: Estado; para: Estado };
export type Relatorio = {
  dias: number;
  partidas: number;
  exercicios: number;
  certos: number;
  aulas: number;
  /** Minutos resolvendo posições. Partidas não entram. */
  minutos: number;
  mudancas: Mudanca[];
};

export function lerRelatorio(
  eventos: readonly EventoGravado[],
  agora: number,
  periodo = 30,
): Relatorio {
  const desde = agora - periodo * DIA;
  const novos = eventos.filter((e) => e.quando >= desde && e.quando <= agora);
  const feitos = novos.flatMap((e) => (e.tipo === 'exercicio-feito' ? [e] : []));
  const provas = provasDosEventos(eventos);
  const antes = montarMapa(
    provas.filter((p) => p.quando < desde),
    desde,
  );
  const depois = montarMapa(provas, agora);
  return {
    dias: sequencia(novos, agora).dias,
    partidas: novos.filter((e) => e.tipo === 'partida-terminada').length,
    exercicios: feitos.length,
    certos: feitos.filter((e) => e.acertou).length,
    aulas: new Set(novos.flatMap((e) => (e.tipo === 'aula-feita' ? [e.aula] : []))).size,
    minutos: Math.round(feitos.reduce((n, e) => n + Math.min(e.ms, 300_000), 0) / 60_000),
    mudancas: depois.flatMap(({ habilidade, estado }, i) => {
      const de = antes[i]?.estado ?? 'nao-sei';
      return de === estado ? [] : [{ habilidade, de, para: estado }];
    }),
  };
}
