import type { Avaliacao, Classe, Cor, Partida } from '@xadrez/core';
import { useEffect, useRef, useState } from 'react';
import { motores } from '../motores/index.ts';
import { abrirLivro } from '../revisao/provar.ts';
import { type Conselho, type Falas, pensar } from './pensar.ts';

const SEM_CLASSES: Classe[] = [];

/** Pensa a cada vez da pessoa. Devolve nulo enquanto não há conselho para esta posição. */
export function useProfessor(pedido: {
  ativo: boolean;
  partida: Partida;
  cor: Cor;
  planoId: string | null;
}): {
  conselho: Conselho | null;
  /** Chegam antes do conselho completo. */
  falas: Falas | null;
  /** Classe de cada lance já visto pelo professor, pelo índice. */
  classes: readonly (Classe | undefined)[];
  falhou: boolean;
} {
  const { ativo, partida, cor, planoId } = pedido;
  const [feito, setFeito] = useState<{
    de: Partida;
    plano: string | null;
    conselho: Conselho;
  } | null>(null);
  const [ditas, setDitas] = useState<{ de: Partida; falas: Falas } | null>(null);
  const [vistas, setVistas] = useState<{ de: Partida; classes: (Classe | undefined)[] } | null>(
    null,
  );
  const [falhou, setFalhou] = useState(false);
  const memoria = useRef(new Map<string, Avaliacao>());

  useEffect(() => {
    if (!ativo) return;
    const parar = new AbortController();
    const aoFalar = (falas: Falas) => {
      if (parar.signal.aborted) return;
      setDitas({ de: partida, falas });
      setVistas((antes) => {
        // Voltar lance ou mudar de caminho descarta o que não faz mais parte da partida.
        const classes = partida.ucis.map((uci, i) =>
          antes?.de.ucis[i] === uci ? antes.classes[i] : undefined,
        );
        for (const p of [falas.meu, falas.dele]) if (p) classes[p.indice] = p.classe;
        return { de: partida, classes };
      });
    };
    void Promise.all([motores.stockfish(), abrirLivro().catch(() => null)])
      .then(([motor, livro]) =>
        pensar(motor, {
          partida,
          cor,
          planoId,
          livro,
          aoFalar,
          memoria: memoria.current,
          sinal: parar.signal,
        }),
      )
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
  return {
    conselho: serve ? feito.conselho : null,
    falas: ativo && ditas?.de === partida ? ditas.falas : null,
    classes: vistas?.classes ?? SEM_CLASSES,
    falhou: ativo && falhou,
  };
}
