import { useSyncExternalStore } from 'react';

type Convite = Event & { prompt: () => Promise<unknown> };

let convite: Convite | null = null;
const ouvintes = new Set<() => void>();
const mudar = (novo: Convite | null) => {
  convite = novo;
  for (const avisar of ouvintes) avisar();
};
// Chega uma vez, logo na abertura: por isso o módulo é carregado em main.tsx.
addEventListener('beforeinstallprompt', (evento) => {
  evento.preventDefault();
  mudar(evento as Convite);
});
addEventListener('appinstalled', () => mudar(null));

const ouvir = (avisar: () => void) => {
  ouvintes.add(avisar);
  return () => void ouvintes.delete(avisar);
};

/** Função que abre o convite do navegador, ou nulo quando ele não oferece instalação. */
export function useInstalar(): (() => void) | null {
  const atual = useSyncExternalStore(ouvir, () => convite);
  return (
    atual &&
    (() => {
      void atual.prompt();
      mudar(null);
    })
  );
}

/** O iPhone não tem convite: só dá para instalar pelo menu do navegador. */
export const instalarPeloMenu = () =>
  /iPhone|iPad/.test(navigator.userAgent) && !matchMedia('(display-mode: standalone)').matches;

/**
 * Versão nova: a página aberta ainda é a antiga até recarregar. Recarrega sozinha, menos com
 * tabuleiro na tela; aí espera a pessoa sair dele.
 */
if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
  const ocupada = () =>
    /^#\/(partida|revisao|treinar\/|estudar\/|conversa|importar)/.test(location.hash);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!ocupada()) return location.reload();
    addEventListener('hashchange', () => !ocupada() && location.reload());
  });
}
