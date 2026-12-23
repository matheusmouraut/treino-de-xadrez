import { APARENCIA_PADRAO, type Aparencia, cssDasPecas } from '@xadrez/ui';
import { useSyncExternalStore } from 'react';

export type Preferencias = Aparencia & {
  coordenadas: boolean;
  destinos: boolean;
  confirmar: boolean;
  figuras: boolean;
  sons: boolean;
  vibrar: boolean;
  /** Calado, o professor só responde quando pedem dica ou plano. */
  calado: boolean;
  /** Quantas linhas o motor mostra no tabuleiro de análise. */
  linhasDoMotor: number;
  busca: Busca;
  setasDoMotor: SetasDoMotor;
  /** Faixa de rating mostrada no explorador. Nula: todos os jogadores. */
  faixaDoExplorador: number | null;
};

export type Busca = 'rapida' | 'normal' | 'funda';
export type SetasDoMotor = 'nenhuma' | 'melhor' | 'todas';

// O index.html lê a mesma chave antes de a página aparecer, para o tema não piscar.
const CHAVE = 'xadrez-preferencias';
const PADRAO: Preferencias = {
  ...APARENCIA_PADRAO,
  coordenadas: true,
  destinos: true,
  confirmar: false,
  figuras: false,
  sons: true,
  vibrar: true,
  calado: false,
  linhasDoMotor: 3,
  busca: 'normal',
  setasDoMotor: 'melhor',
  faixaDoExplorador: null,
};

function ler(): Preferencias {
  try {
    return { ...PADRAO, ...(JSON.parse(localStorage.getItem(CHAVE) ?? '{}') as object) };
  } catch {
    return PADRAO;
  }
}

let atual = ler();
const ouvintes = new Set<() => void>();
const escuro = matchMedia('(prefers-color-scheme: dark)');
const estilo = document.createElement('style');
document.head.append(estilo);
let pecasVestidas = '';

function vestir() {
  const { dataset } = document.documentElement;
  dataset.cor = atual.cor;
  dataset.tema = atual.modo === 'aparelho' ? (escuro.matches ? 'escuro' : 'claro') : atual.modo;
  dataset.tabCor = atual.tabuleiro;
  if (pecasVestidas !== atual.pecas) {
    estilo.textContent = cssDasPecas(atual.pecas);
    pecasVestidas = atual.pecas;
  }
  const barra = getComputedStyle(document.documentElement).getPropertyValue('--barra');
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', barra);
}
escuro.addEventListener('change', vestir);
vestir();

export function preferir(mudancas: Partial<Preferencias>) {
  atual = { ...atual, ...mudancas };
  try {
    localStorage.setItem(CHAVE, JSON.stringify(atual));
  } catch {
    // Sem armazenamento, a escolha vale só nesta visita.
  }
  vestir();
  ouvintes.forEach((avisar) => avisar());
}

export const preferencias = () => atual;

export const usePreferencias = () =>
  useSyncExternalStore((avisar) => {
    ouvintes.add(avisar);
    return () => ouvintes.delete(avisar);
  }, preferencias);
