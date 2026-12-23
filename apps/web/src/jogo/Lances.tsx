import { type Classe, type LanceFeito, paraPortugues } from '@xadrez/core';
import { useEffect, useRef } from 'react';
import { usePreferencias } from '../dados/preferencias.ts';
import { Selo } from '../revisao/Selo.tsx';

const FIGURAS: Record<string, string> = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞' };
export const escreverLance = (san: string, figuras: boolean) =>
  figuras ? san.replace(/[KQRBN]/g, (l) => FIGURAS[l] ?? l) : paraPortugues(san);

/** Faixa horizontal no celular, planilha no computador. `vendo` conta posições: 0 é a inicial. */
export function Lances(props: {
  lances: readonly LanceFeito[];
  vendo: number;
  aoVer: (posicao: number) => void;
  /** Número do primeiro lance, quando a posição inicial não é a normal. */
  primeiro?: number;
  /** Selo depois do lance, com o nome para leitor de tela. */
  sinais?: readonly (Classe | null | undefined)[];
}) {
  const { lances, vendo, aoVer, primeiro = 1 } = props;
  // Quando as pretas começam, a primeira linha fica só com o lance delas.
  const pulo = lances[0]?.cor === 'black' ? 1 : 0;
  const { figuras } = usePreferencias();
  const lista = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const caixa = lista.current;
    if (!caixa) return;
    const mostrarAtual = () => {
      const atual = caixa.querySelector<HTMLElement>('[aria-current]');
      caixa.scrollTo({
        left: atual ? atual.offsetLeft - caixa.clientWidth + atual.offsetWidth + 24 : 0,
        top: atual ? atual.offsetTop - caixa.clientHeight / 2 : 0,
      });
    };
    // A faixa vira planilha quando a tela alarga. O observador também chama uma vez no começo.
    const olho = new ResizeObserver(mostrarAtual);
    olho.observe(caixa);
    return () => olho.disconnect();
  }, [vendo, lances.length]);

  const botao = (i: number) => {
    const lance = lances[i];
    if (!lance) return null;
    return (
      <button
        type="button"
        aria-current={vendo === i + 1 ? 'true' : undefined}
        onClick={() => aoVer(i + 1)}
      >
        {escreverLance(lance.san, figuras)}
        {props.sinais?.[i] && <Selo classe={props.sinais[i]} comNome />}
      </button>
    );
  };
  return (
    <ol className="lances" ref={lista} aria-label="Lances" tabIndex={0}>
      {Array.from({ length: Math.ceil((lances.length + pulo) / 2) }, (_, n) => (
        <li key={n}>
          <span className="num">{n + primeiro}</span>
          {n * 2 < pulo ? <span className="num">…</span> : botao(n * 2 - pulo)}
          {botao(n * 2 + 1 - pulo)}
        </li>
      ))}
    </ol>
  );
}
