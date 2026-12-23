import { useSyncExternalStore } from 'react';

const ambiente = import.meta.env as Record<string, string | undefined>;
const [url, chave] = [ambiente.VITE_SUPABASE_URL, ambiente.VITE_SUPABASE_CHAVE];

/** Nulo quando o app foi montado sem servidor: conta e partida por link não aparecem. */
export const SERVIDOR = url && chave ? { url, chave } : null;

/** Onde a biblioteca de contas guarda a sessão. */
export const CHAVE_DA_SESSAO = 'xadrez-conta';
export const temSessao = () => !!SERVIDOR && !!localStorage.getItem(CHAVE_DA_SESSAO);

const CHAVE = 'xadrez-em-jogo';
const ouvintes = new Set<() => void>();
/** Partida contra pessoa que está correndo agora. Enquanto existir, a ajuda do app fica fechada. */
export const emJogo = () => (SERVIDOR ? localStorage.getItem(CHAVE) : null);
export function marcarEmJogo(sala: string | null) {
  if (emJogo() === sala) return;
  if (sala) localStorage.setItem(CHAVE, sala);
  else localStorage.removeItem(CHAVE);
  ouvintes.forEach((avisar) => avisar());
}
const ouvir = (avisar: () => void) => {
  ouvintes.add(avisar);
  // Outra aba do mesmo navegador também fecha a ajuda.
  addEventListener('storage', avisar);
  return () => {
    ouvintes.delete(avisar);
    removeEventListener('storage', avisar);
  };
};
export const useEmJogo = () => useSyncExternalStore(ouvir, emJogo);
