import type { LancesDosJogadores } from '@xadrez/content';
import { preferir, usePreferencias } from '../dados/preferencias.ts';

/** "1200 a 1799", pelo começo de cada faixa. */
const nomeDaFaixa = (faixas: readonly number[], i: number) => {
  const proxima = faixas[i + 1];
  if (!i) return `Abaixo de ${proxima}`;
  return proxima ? `${faixas[i]} a ${proxima - 1}` : `${faixas[i]} ou mais`;
};

/** De que jogadores vêm as frequências. Vale para o explorador e para o treino do repertório. */
export function FaixaDosJogadores({ base }: { base: LancesDosJogadores }) {
  const { faixaDoExplorador: faixa } = usePreferencias();
  return (
    <label className="faixa-dos-jogadores">
      Rating dos jogadores
      <select
        className="campo"
        value={faixa ?? 'todos'}
        onChange={(e) =>
          preferir({
            faixaDoExplorador: e.target.value === 'todos' ? null : Number(e.target.value),
          })
        }
      >
        <option value="todos">Todos</option>
        {base.faixas.map((_, i) => (
          <option key={i} value={i}>
            {nomeDaFaixa(base.faixas, i)}
          </option>
        ))}
      </select>
    </label>
  );
}
