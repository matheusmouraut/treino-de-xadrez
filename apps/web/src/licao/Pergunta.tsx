import { linhaEmPortugues, Partida } from '@xadrez/core';
import { PeaoProfessor } from '@xadrez/ui';
import { useMemo, useState } from 'react';
import { gravarEvento } from '../dados/banco.ts';
import { usePreferencias } from '../dados/preferencias.ts';
import { tocar } from '../sons.ts';
import { Mesa } from '../tabuleiro/Mesa.tsx';
import { Tabuleiro } from '../tabuleiro/Tabuleiro.tsx';
import type { Licao, PerguntaDaLicao } from './montar.ts';

/** A pergunta do fim da aula. A resposta é um lance no tabuleiro. */
export function Pergunta(props: {
  pergunta: PerguntaDaLicao;
  licao: Licao;
  aoVoltar: () => void;
  /** Quando a aula continua depois da resposta. */
  aoSeguir: (() => void) | undefined;
}) {
  const { pergunta, licao, aoVoltar, aoSeguir } = props;
  const { coordenadas, destinos: mostrarDestinos } = usePreferencias();
  const antes = useMemo(() => Partida.nova(pergunta.fen), [pergunta.fen]);
  const destinos = useMemo(() => antes.destinos() as Map<string, string[]>, [antes]);
  const [feita, setFeita] = useState<Partida | null>(null);
  const [erros, setErros] = useState(0);
  const [errado, setErrado] = useState('');

  const responder = (uci: string, mostrou = false) => {
    const depois = antes.jogar(uci);
    const feito = depois.ucis.at(-1) as string;
    if (!pergunta.aceita.includes(feito)) {
      setErros(erros + 1);
      setErrado(linhaEmPortugues(antes.posicao, [uci])[0] ?? uci);
      return;
    }
    tocar('lance');
    setFeita(depois);
    void gravarEvento({ tipo: 'aula-feita', aula: pergunta.id, acertou: !erros && !mostrou });
  };
  const mostrada = feita ?? antes;
  return (
    <Mesa
      solta
      titulo={`${licao.nome}: pergunta`}
      tabuleiro={
        <Tabuleiro
          fen={mostrada.fen}
          orientacao={pergunta.vez}
          vez={mostrada.vez}
          xeque={mostrada.posicao.isCheck()}
          ultimo={feita?.ucis.at(-1)}
          minhaCor={feita ? undefined : pergunta.vez}
          destinos={destinos}
          aoJogar={(de, para) => responder(de + para)}
          coordenadas={coordenadas}
          mostrarDestinos={mostrarDestinos}
          versao={erros}
        />
      }
    >
      <div className="topo-da-aula">
        <p className="titulo">{licao.nome}</p>
        <a className="ligacao" href={licao.voltar.href}>
          {licao.voltar.nome}
        </a>
      </div>
      <div className="fala alta" aria-live="polite">
        <PeaoProfessor humor={feita ? 'contente' : 'pensando'} />
        <div>
          <p className="titulo">{feita ? 'Isso' : 'Agora você'}</p>
          <p>{feita ? pergunta.certo : pergunta.texto}</p>
          {!feita && errado && (
            <p className="regra">
              {errado} não é a resposta. {pergunta.dica}
            </p>
          )}
        </div>
      </div>
      <div className="acoes rodape">
        <button type="button" className="b" onClick={aoVoltar}>
          Rever a aula
        </button>
        {feita && aoSeguir ? (
          <button type="button" className="b forte" onClick={aoSeguir}>
            Continuar
          </button>
        ) : feita ? (
          <a className="b forte" href={licao.praticar.href}>
            {licao.praticar.nome}
          </a>
        ) : (
          <button
            type="button"
            className="b"
            disabled={erros < 2}
            onClick={() => responder(pergunta.aceita[0] as string, true)}
          >
            Mostrar
          </button>
        )}
      </div>
      {feita &&
        !aoSeguir &&
        licao.blocos.map(({ titulo, itens }) => (
          <section key={titulo} className="bloco">
            <h2>{titulo}</h2>
            <ul>
              {itens.map((i) => (
                <li key={i}>{i}</li>
              ))}
            </ul>
          </section>
        ))}
    </Mesa>
  );
}
