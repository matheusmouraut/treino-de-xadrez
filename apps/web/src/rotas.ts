import { useSyncExternalStore } from 'react';

// Rotas no hash: funcionam sem internet e sem regra no servidor.
export type Rota =
  | { tela: 'hoje' }
  | { tela: 'jogar' }
  | { tela: 'treinar' }
  | { tela: 'sessao'; id: string }
  | { tela: 'mates' }
  | { tela: 'corrida'; id: 'corrida' | 'sobrevivencia' }
  | { tela: 'estudar' }
  | { tela: 'linha'; id: string }
  | { tela: 'final'; id: string }
  | { tela: 'conversa' }
  | { tela: 'partida'; id: string }
  /** `lance` abre a revisão já naquela posição. */
  | { tela: 'revisao'; id: string; lance?: number }
  | { tela: 'importar' }
  | { tela: 'perfil' }
  | { tela: 'aparencia' };

function lerRota(hash: string): Rota {
  const [tela, id, lance] = hash.replace(/^#\/?/, '').split('/');
  if (tela === 'partida' && id) return { tela, id };
  if (tela === 'revisao' && id) {
    return { tela, id, ...(/^\d+$/.test(lance ?? '') && { lance: Number(lance) }) };
  }
  if (tela === 'treinar' && id === 'mates') return { tela: 'mates' };
  if (tela === 'treinar' && (id === 'corrida' || id === 'sobrevivencia')) {
    return { tela: 'corrida', id };
  }
  if (tela === 'treinar') return id ? { tela: 'sessao', id } : { tela };
  if (tela === 'estudar') {
    return (id === 'linha' || id === 'final') && lance ? { tela: id, id: lance } : { tela };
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
