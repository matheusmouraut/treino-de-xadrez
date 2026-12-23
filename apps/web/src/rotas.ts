import type { Cor } from '@xadrez/core';
import type { TipoDeLicao } from './licao/montar.ts';
import type { Aba } from './telas/Estudar.tsx';
import { useSyncExternalStore } from 'react';

// Rotas no hash: funcionam sem internet e sem regra no servidor.
const LICOES = new Set(['tema', 'padrao', 'abertura', 'final', 'plano', 'teoria', 'partida']);

export type Rota =
  | { tela: 'hoje' }
  | { tela: 'jogar' }
  | { tela: 'treinar' }
  | { tela: 'sessao'; id: string }
  | { tela: 'mates' }
  | { tela: 'ciclos' }
  | { tela: 'volta' }
  | { tela: 'corrida'; id: 'corrida' | 'sobrevivencia' }
  | { tela: 'estudar'; aba: Aba }
  | { tela: 'licao'; tipo: TipoDeLicao; id: string }
  | { tela: 'creditos' }
  | { tela: 'repertorio' }
  | { tela: 'linha'; id: string }
  /** `lances` já vêm no tabuleiro, em UCI. */
  | { tela: 'montar'; cor: Cor; lances: string[] }
  | { tela: 'final'; id: string }
  | { tela: 'conversa' }
  | { tela: 'partida'; id: string }
  /** `lance` abre a revisão já naquela posição. */
  | { tela: 'revisao'; id: string; lance?: number }
  | { tela: 'importar' }
  | { tela: 'perfil' }
  | { tela: 'aparencia' };

function lerRota(hash: string): Rota {
  const [tela, id, lance, resto] = hash.replace(/^#\/?/, '').split('/');
  if (tela === 'partida' && id) return { tela, id };
  if (tela === 'revisao' && id) {
    return { tela, id, ...(/^\d+$/.test(lance ?? '') && { lance: Number(lance) }) };
  }
  if (tela === 'treinar' && id === 'mates') return { tela: 'mates' };
  if (tela === 'treinar' && id === 'ciclos') return { tela: lance === 'volta' ? lance : id };
  if (tela === 'treinar' && (id === 'corrida' || id === 'sobrevivencia')) {
    return { tela: 'corrida', id };
  }
  if (tela === 'treinar') return id ? { tela: 'sessao', id } : { tela };
  if (tela === 'creditos') return { tela };
  if (tela === 'licao' && lance && LICOES.has(id ?? '')) {
    return { tela, tipo: id as TipoDeLicao, id: lance };
  }
  if (tela === 'estudar') {
    if (id === 'repertorio') return { tela: id };
    if (id === 'montar') {
      return {
        tela: id,
        cor: lance === 'black' ? 'black' : 'white',
        lances: resto?.split('-') ?? [],
      };
    }
    if ((id === 'linha' || id === 'final') && lance) return { tela: id, id: lance };
    return {
      tela,
      aba: id === 'finais' || id === 'meio-jogo' || id === 'aberturas' ? id : 'teoria',
    };
  }
  if (tela === 'jogar') return { tela };
  if (tela === 'conversa' || tela === 'perfil' || tela === 'aparencia' || tela === 'importar') {
    return { tela };
  }
  return { tela: 'hoje' };
}

const ouvir = (avisar: () => void) => {
  addEventListener('hashchange', avisar);
  return () => removeEventListener('hashchange', avisar);
};

export const useRota = (): Rota => lerRota(useSyncExternalStore(ouvir, () => location.hash));

export function irPara(caminho: string, opcoes: { trocar?: boolean } = {}) {
  if (opcoes.trocar) {
    history.replaceState(null, '', `#/${caminho}`);
    dispatchEvent(new HashChangeEvent('hashchange'));
  } else location.hash = `/${caminho}`;
}
