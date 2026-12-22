import type { ReactNode } from 'react';

/** Tabuleiro de um lado e painel do outro. No celular, um embaixo do outro. */
export function Mesa(props: {
  /** O painel não estica para a altura do tabuleiro. */
  solta?: boolean;
  titulo: string;
  tabuleiro: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mesa revisao">
      <h1 className="oculto">{props.titulo}</h1>
      <div className="tab-e-lados">
        <div className="area-do-tabuleiro">{props.tabuleiro}</div>
      </div>
      <div className="painel" data-solta={props.solta}>
        {props.children}
      </div>
    </div>
  );
}
