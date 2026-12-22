import { useSyncExternalStore } from 'react';

// Rotas no hash: funcionam sem internet e sem regra no servidor.
export type Rota =
  | { tela: 'jogar' }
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
  if (tela === 'conversa' || tela === 'perfil' || tela === 'aparencia' || tela === 'importar') {
    return { tela };
  }
  return { tela: 'jogar' };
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
