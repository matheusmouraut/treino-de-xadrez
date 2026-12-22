import type { Cor } from '@xadrez/core';
import { DesenhoDePeca } from '@xadrez/ui';
import { useEffect, useRef } from 'react';
import { usePreferencias } from '../dados/preferencias.ts';

const ESCOLHAS = [
  ['queen', 'q', 'Dama'],
  ['knight', 'n', 'Cavalo'],
  ['rook', 'r', 'Torre'],
  ['bishop', 'b', 'Bispo'],
] as const;

/** Escolha da peça, em cima da coluna onde o peão chegou. */
export function Promocao(props: {
  casa: string;
  cor: Cor;
  orientacao: Cor;
  aoEscolher: (letra: 'q' | 'n' | 'r' | 'b') => void;
  aoCancelar: () => void;
}) {
  const { casa, cor, orientacao, aoEscolher, aoCancelar } = props;
  const { pecas } = usePreferencias();
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => caixa.current?.querySelector('button')?.focus(), []);
  const coluna = 'abcdefgh'.indexOf(casa.charAt(0));
  const visivel = orientacao === 'white' ? coluna : 7 - coluna;
  return (
    <div
      ref={caixa}
      className="promocao"
      role="dialog"
      aria-label="Promover a"
      style={{
        ...(visivel < 4 ? { left: `${visivel * 12.5}%` } : { right: `${(7 - visivel) * 12.5}%` }),
        [cor === orientacao ? 'top' : 'bottom']: 0,
      }}
      onKeyDown={(evento) => {
        evento.stopPropagation();
        if (evento.key === 'Escape') aoCancelar();
      }}
    >
      {ESCOLHAS.map(([peca, letra, nome]) => (
        <button key={letra} type="button" aria-label={nome} onClick={() => aoEscolher(letra)}>
          <DesenhoDePeca peca={peca} cor={cor} jogo={pecas} />
        </button>
      ))}
    </div>
  );
}
