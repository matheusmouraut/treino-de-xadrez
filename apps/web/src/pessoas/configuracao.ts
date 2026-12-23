import { useSyncExternalStore } from 'react';

const ambiente = import.meta.env as Record<string, string | undefined>;
const [url, chave] = [ambiente.VITE_SUPABASE_URL, ambiente.VITE_SUPABASE_CHAVE];

/** Nulo quando o app foi montado sem servidor: conta e partida por link não aparecem. */
export const SERVIDOR = url && chave ? { url, chave } : null;

/** Conta pede um serviço de e-mail que entregue o código. Sem ele, só há partida por link. */
export const COM_CONTAS = !!SERVIDOR && ambiente.VITE_CONTAS === 'sim';

/** Onde a biblioteca de contas guarda a sessão. */
export const CHAVE_DA_SESSAO = 'xadrez-conta';
export const temSessao = () => !!SERVIDOR && !!localStorage.getItem(CHAVE_DA_SESSAO);

const CHAVE = 'xadrez-em-jogo';
const ouvintes = new Set<() => void>();
/** Endereço da partida contra pessoa que está correndo agora, aqui ou no Lichess. Enquanto existir, a ajuda do app fica fechada. */
export const emJogo = () => localStorage.getItem(CHAVE);
export function marcarEmJogo(rota: string | null) {
  if (emJogo() === rota) return;
  if (rota) localStorage.setItem(CHAVE, rota);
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
