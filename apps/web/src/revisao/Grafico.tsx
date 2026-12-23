import type { LanceAnalisado } from '@xadrez/core';
import { emDestaque } from './classes.ts';

/** Chance de vitória das brancas ao longo da partida. Tocar leva ao lance. */
export function Grafico(props: {
  lances: readonly LanceAnalisado[];
  vendo: number;
  aoVer: (posicao: number) => void;
}) {
  const { lances, vendo, aoVer } = props;
  const total = Math.max(1, lances.length);
  const y = [50, ...lances.map((l) => (l.cor === 'white' ? 100 - l.depois : l.depois))];
  const x = (i: number) => (i / total) * 300;
  const pontos = y.map((v, i) => `${x(i).toFixed(1)} ${(v * 0.6).toFixed(1)}`).join('L');
  return (
    <label className="grafico">
      <span className="oculto">Chance das brancas ao longo da partida. Lance</span>
      <svg viewBox="0 0 300 60" preserveAspectRatio="none" aria-hidden="true">
        <path className="fundo" d="M0 0h300v60H0Z" />
        <path className="area" d={`M0 60L${pontos}L300 60Z`} />
        <path className="meio" d="M0 30h300" />
        <path className="agora" d={`M${x(vendo)} 0v60`} />
        {lances.map(({ classe }, i) =>
          emDestaque(classe) ? (
            // Traço de comprimento zero com ponta redonda: o ponto não deforma quando o gráfico estica.
            <path
              key={i}
              className="ponto"
              data-classe={classe}
              d={`M${x(i + 1).toFixed(1)} ${Math.min(54, Math.max(6, (y[i + 1] as number) * 0.6)).toFixed(1)}h0.01`}
            />
          ) : null,
        )}
      </svg>
      <input
        type="range"
        min={0}
        max={lances.length}
        value={vendo}
        onChange={(e) => aoVer(Number(e.target.value))}
      />
    </label>
  );
}
