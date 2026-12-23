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
  /** Selo depois do lance, com o nome para leitor de tela. */
  sinais?: readonly (Classe | null | undefined)[];
}) {
  const { lances, vendo, aoVer } = props;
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
      {Array.from({ length: Math.ceil(lances.length / 2) }, (_, n) => (
        <li key={n}>
          <span className="num">{n + 1}</span>
          {botao(n * 2)}
          {botao(n * 2 + 1)}
        </li>
      ))}
    </ol>
  );
}
