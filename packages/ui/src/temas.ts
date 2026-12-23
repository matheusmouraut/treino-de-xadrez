import type { TipoDeAzulejo } from './desenhos.tsx';
import type { JogoDePecas } from './pecas.ts';

export const CORES = {
  noite: { nome: 'Noite', azulejo: 'rei' },
  azulejo: { nome: 'Azulejo', azulejo: 'dama' },
  barro: { nome: 'Barro', azulejo: 'bispo' },
  ipe: { nome: 'Ipê', azulejo: 'cavalo' },
  jabuticaba: { nome: 'Jabuticaba', azulejo: 'peao' },
  contraste: { nome: 'Contraste', azulejo: 'torre' },
} satisfies Record<string, { nome: string; azulejo: TipoDeAzulejo }>;
export type CorDoTema = keyof typeof CORES;

export const MODOS = { aparelho: 'Igual ao aparelho', claro: 'Claro', escuro: 'Escuro' } as const;
export type Modo = keyof typeof MODOS;

export const TABULEIROS = {
  tema: 'Do tema',
  verde: 'Verde',
  pedra: 'Pedra',
  madeira: 'Madeira',
  mar: 'Mar',
} as const;
export type CorDoTabuleiro = keyof typeof TABULEIROS;

export const PECAS_NOMES: Record<JogoDePecas, string> = {
  bloco: 'Bloco',
  classica: 'Clássica',
  geometrica: 'Geométrica',
};

export type Aparencia = {
  cor: CorDoTema;
  modo: Modo;
  tabuleiro: CorDoTabuleiro;
  pecas: JogoDePecas;
};

export const APARENCIA_PADRAO: Aparencia = {
  cor: 'noite',
  modo: 'escuro',
  tabuleiro: 'tema',
  pecas: 'bloco',
};
