import {
  Azulejo,
  CORES,
  type CorDoTabuleiro,
  type CorDoTema,
  DesenhoDePeca,
  type JogoDePecas,
  type Modo,
  MODOS,
  PECAS_NOMES,
  TABULEIROS,
} from '@xadrez/ui';
import { type Preferencias, preferir, usePreferencias } from '../dados/preferencias.ts';
import { Miniatura } from '../tabuleiro/Tabuleiro.tsx';

const PREVIA = 'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQ1RK1';

type Chave = {
  [K in keyof Preferencias]: Preferencias[K] extends boolean ? K : never;
}[keyof Preferencias];
const CHAVES: [Chave, string][] = [
  ['coordenadas', 'Coordenadas'],
  ['destinos', 'Casas possíveis'],
  ['confirmar', 'Confirmar cada lance'],
  ['figuras', 'Lances com figuras'],
  ['sons', 'Sons'],
  ['vibrar', 'Vibrar em captura e xeque'],
];

export function Aparencia() {
  const atual = usePreferencias();
  const modoReal = document.documentElement.dataset.tema;
  return (
    <div className="pagina aparencia">
      <h1>Aparência</h1>
      <fieldset className="grupo-temas">
        <legend className="titulo">Tema</legend>
        <div className="temas">
          {(Object.keys(CORES) as CorDoTema[]).map((cor) => (
            <label key={cor} className="cartao-tema" data-cor={cor} data-tema={modoReal}>
              <input
                type="radio"
                name="tema"
                checked={atual.cor === cor}
                onChange={() => preferir({ cor })}
              />
              <Azulejo tipo={CORES[cor].azulejo} colunas={6} linhas={3} />
              <span>{CORES[cor].nome}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="previa">
        <Miniatura fen={PREVIA} />
      </div>
      <fieldset>
        <legend className="titulo">Claro ou escuro</legend>
        <div className="opcoes">
          {(Object.keys(MODOS) as Modo[]).map((modo) => (
            <label key={modo} className="opcao">
              <input
                type="radio"
                name="modo"
                checked={atual.modo === modo}
                onChange={() => preferir({ modo })}
              />
              {MODOS[modo]}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="titulo">Cores do tabuleiro</legend>
        <div className="opcoes">
          {(Object.keys(TABULEIROS) as CorDoTabuleiro[]).map((tabuleiro) => (
            <label key={tabuleiro} className="opcao">
              <input
                type="radio"
                name="tabuleiro"
                checked={atual.tabuleiro === tabuleiro}
                onChange={() => preferir({ tabuleiro })}
              />
              <span
                className="casas-amostra"
                {...(tabuleiro === 'tema'
                  ? { 'data-cor': atual.cor }
                  : { 'data-tab-cor': tabuleiro })}
              />
              {TABULEIROS[tabuleiro]}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="titulo">Peças</legend>
        <div className="opcoes">
          {(Object.keys(PECAS_NOMES) as JogoDePecas[]).map((pecas) => (
            <label key={pecas} className="opcao">
              <input
                type="radio"
                name="pecas"
                checked={atual.pecas === pecas}
                onChange={() => preferir({ pecas })}
              />
              <span className="peca-amostra">
                <DesenhoDePeca peca="knight" jogo={pecas} />
              </span>
              {PECAS_NOMES[pecas]}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="titulo">Durante a partida</legend>
        <div className="opcoes">
          {CHAVES.map(([chave, nome]) => (
            <label key={chave} className="opcao">
              <input
                type="checkbox"
                checked={atual[chave]}
                onChange={(e) => preferir({ [chave]: e.target.checked })}
              />
              {nome}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
