import type { Cor, Partida } from '@xadrez/core';
import { useEffect, useState } from 'react';
import { motores } from '../motores/index.ts';
import { type Conselho, pensar } from './pensar.ts';

/** Pensa a cada vez da pessoa. Devolve nulo enquanto não há conselho para esta posição. */
export function useProfessor(pedido: {
  ativo: boolean;
  partida: Partida;
  cor: Cor;
  planoId: string | null;
}): { conselho: Conselho | null; falhou: boolean } {
  const { ativo, partida, cor, planoId } = pedido;
  const [feito, setFeito] = useState<{
    de: Partida;
    plano: string | null;
    conselho: Conselho;
  } | null>(null);
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    if (!ativo) return;
    const parar = new AbortController();
    void motores
      .stockfish()
      .then((motor) => pensar(motor, { partida, cor, planoId, sinal: parar.signal }))
      .then(
        (conselho) => {
          if (parar.signal.aborted) return;
          setFeito({ de: partida, plano: planoId, conselho });
          setFalhou(false);
        },
        () => !parar.signal.aborted && setFalhou(true),
      );
    return () => parar.abort();
  }, [ativo, partida, cor, planoId]);

  const serve = ativo && feito?.de === partida && feito.plano === planoId;
  return { conselho: serve ? feito.conselho : null, falhou: ativo && falhou };
}
