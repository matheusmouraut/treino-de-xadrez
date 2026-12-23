import type { Quadro } from '@xadrez/core';
import { useEffect, useRef } from 'react';

/** Anda pelos lances já explicados. */
export function Passeio(props: {
  quadros: readonly Quadro[];
  onde: number;
  /** Botões nas pontas, quando a tela não tem outros para andar. */
  setas?: boolean;
  aoIr: (onde: number) => void;
}) {
  const { quadros, onde, setas = false, aoIr } = props;
  const fita = useRef<HTMLOListElement>(null);
  // Aula com passos sem lance conta desde a primeira parada. Linha de lances começa no lance.
  const primeiro = quadros.slice(1).some((q) => !q.san) ? 0 : 1;
  useEffect(() => {
    const atual = fita.current?.querySelector<HTMLElement>('[aria-current]');
    if (atual && fita.current) {
      fita.current.scrollTo({ left: atual.offsetLeft - fita.current.clientWidth / 2 + 30 });
    }
  }, [onde]);
  return (
    <div className="passeio">
      {setas && (
        <button
          type="button"
          className="seta"
          aria-label="Lance anterior"
          disabled={!onde}
          onClick={() => aoIr(onde - 1)}
        >
          ‹
        </button>
      )}
      <ol className="sequencia" ref={fita} aria-label="Lances">
        {quadros.slice(primeiro).map((q, i) => (
          <li key={i}>
            <button
              type="button"
              aria-current={onde === i + primeiro ? 'step' : undefined}
              onClick={() => aoIr(i + primeiro)}
            >
              {q.san ?? <span aria-label={`Passo ${i + 1}`}>{i + 1}</span>}
            </button>
          </li>
        ))}
      </ol>
      {setas && (
        <button
          type="button"
          className="seta"
          aria-label="Próximo lance"
          disabled={onde === quadros.length - 1}
          onClick={() => aoIr(onde + 1)}
        >
          ›
        </button>
      )}
    </div>
  );
}
