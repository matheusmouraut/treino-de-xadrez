import type { LanceAnalisado } from '@xadrez/core';

/** Chance de vitória das brancas ao longo da partida. Tocar leva ao lance. */
export function Grafico(props: {
  lances: readonly LanceAnalisado[];
  vendo: number;
  momentos: readonly number[];
  aoVer: (posicao: number) => void;
}) {
  const { lances, vendo, momentos, aoVer } = props;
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
        {momentos.map((i) => (
          <path key={i} className="momento" d={`M${x(i + 1)} 0v60`} />
        ))}
        <path className="agora" d={`M${x(vendo)} 0v60`} />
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
