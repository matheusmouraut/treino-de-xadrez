import type { Cor, Experiencia, Fim, Incomodo, Objetivo, Ritmo } from '@xadrez/core';
import { pontos } from '@xadrez/core';

type OpcaoDeRitmo = { id: string; nome: string; ritmo: Ritmo | null };
export const RITMO_PADRAO: OpcaoDeRitmo = {
  id: '10+0',
  nome: '10 min',
  ritmo: { base: 600_000, acrescimo: 0 },
};
export const RITMOS: OpcaoDeRitmo[] = [
  { id: 'livre', nome: 'Sem relógio', ritmo: null },
  { id: '3+2', nome: '3+2', ritmo: { base: 180_000, acrescimo: 2000 } },
  { id: '5+3', nome: '5+3', ritmo: { base: 300_000, acrescimo: 3000 } },
  RITMO_PADRAO,
  { id: '15+10', nome: '15+10', ritmo: { base: 900_000, acrescimo: 10_000 } },
  { id: '30+20', nome: '30+20', ritmo: { base: 1_800_000, acrescimo: 20_000 } },
];

export const OBJETIVOS: Record<Objetivo, string> = {
  base: 'Aprender a base',
  evoluir: 'Parar de empacar e evoluir',
  competir: 'Jogar torneios',
  diversao: 'Jogar melhor por diversão',
};

export const EXPERIENCIAS: Record<Experiencia, string> = {
  comecando: 'Sei mover as peças e pouco mais',
  'as-vezes': 'Jogo de vez em quando',
  online: 'Jogo online com frequência',
  clube: 'Jogo em clube ou torneio',
};

export const INCOMODOS: Record<Incomodo, string> = {
  'entrego-pecas': 'Entrego peças',
  'nao-vejo-taticas': 'Não vejo táticas',
  'sem-plano': 'Não sei para onde ir no meio-jogo',
  aberturas: 'Me perco na abertura',
  finais: 'Não sei jogar finais',
  tempo: 'Falta tempo no relógio',
  'nao-sei': 'Não sei dizer',
};

const COMO: Record<Fim['motivo'], string> = {
  mate: 'por xeque-mate',
  afogamento: 'por afogamento',
  'material insuficiente': 'por falta de material',
  repetição: 'por repetição',
  '50 lances': 'pela regra dos 50 lances',
  tempo: 'no tempo',
  desistência: 'por desistência',
  acordo: 'por acordo',
  'não informado': '',
};

export function textoDoFim(fim: Fim, cor: Cor): string {
  const p = pontos(fim.resultado, cor);
  return `${p === 1 ? 'Vitória' : p === 0 ? 'Derrota' : 'Empate'} ${COMO[fim.motivo]}`.trim();
}

export function relogioLegivel(ms: number): string {
  if (ms < 10_000) return `0:0${(Math.floor(ms / 100) / 10).toFixed(1).replace('.', ',')}`;
  const s = Math.ceil(ms / 1000);
  const horas = Math.floor(s / 3600);
  const minutos = Math.floor(s / 60) % 60;
  const segundos = String(s % 60).padStart(2, '0');
  return horas
    ? `${horas}:${String(minutos).padStart(2, '0')}:${segundos}`
    : `${minutos}:${segundos}`;
}

const data = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' });
export const dataCurta = (quando: number) => data.format(quando).replace('.', '');

export const lancesCheios = (meios: number) => {
  const n = Math.ceil(meios / 2);
  return `${n} ${n === 1 ? 'lance' : 'lances'}`;
};

export const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
