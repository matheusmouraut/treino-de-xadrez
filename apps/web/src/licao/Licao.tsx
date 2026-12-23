import { PeaoProfessor } from '@xadrez/ui';
import { useEffect, useState } from 'react';
import { usePreferencias } from '../dados/preferencias.ts';
import { tocar } from '../sons.ts';
import { Mesa } from '../tabuleiro/Mesa.tsx';
import { Tabuleiro } from '../tabuleiro/Tabuleiro.tsx';
import { type Licao as Dados, montarLicao, type TipoDeLicao } from './montar.ts';
import { Passeio } from './Passeio.tsx';
import { Pergunta } from './Pergunta.tsx';

const SEM_LANCES = new Map<string, string[]>();
const SEM_SETAS: string[] = [];

/** Aula com exemplo no tabuleiro. Dentro de um treino, `aoFechar` volta para o exercício. */
export function Licao(props: { tipo: TipoDeLicao; id: string; aoFechar?: () => void }) {
  const { tipo, id, aoFechar } = props;
  const [licao, setLicao] = useState<Dados | null>();
  useEffect(() => {
    let vale = true;
    montarLicao(tipo, id).then(
      (l) => vale && setLicao(l),
      () => vale && setLicao(null),
    );
    return () => {
      vale = false;
    };
  }, [tipo, id]);
  if (licao === undefined) return <p className="pagina">Abrindo</p>;
  if (!licao) {
    return (
      <div className="pagina">
        <h1>Aula não encontrada</h1>
        <a className="b" href="#/estudar">
          Voltar para Estudar
        </a>
      </div>
    );
  }
  return <Aula key={`${tipo}/${id}`} licao={licao} aoFechar={aoFechar} />;
}

function Aula(props: { licao: Dados; aoFechar: (() => void) | undefined }) {
  const { licao, aoFechar } = props;
  const { coordenadas } = usePreferencias();
  const [qual, setQual] = useState(0);
  const [onde, setOnde] = useState(0);
  const exemplo = licao.exemplos[qual];
  if (exemplo?.pergunta && onde === exemplo.quadros.length) {
    return (
      <Pergunta
        pergunta={exemplo.pergunta}
        licao={licao}
        aoVoltar={() => setOnde(exemplo.quadros.length - 1)}
        aoSeguir={
          qual < licao.exemplos.length - 1
            ? () => {
                setQual(qual + 1);
                setOnde(0);
              }
            : undefined
        }
      />
    );
  }
  const quadro = exemplo?.quadros[onde];
  if (!exemplo || !quadro) return null;
  const fim = onde === exemplo.quadros.length - 1;
  const ir = (n: number) => {
    setOnde(n);
    if (n > onde) tocar(exemplo.quadros[n]?.xeque ? 'xeque' : 'lance');
  };
  const praticar = exemplo.praticar ?? licao.praticar.href;
  return (
    <Mesa
      solta
      titulo={licao.nome}
      tabuleiro={
        <Tabuleiro
          key={exemplo.id}
          fen={quadro.fen}
          orientacao={exemplo.cor}
          vez={quadro.vez}
          xeque={quadro.xeque}
          ultimo={quadro.uci}
          destinos={SEM_LANCES}
          coordenadas={coordenadas}
          marcas={quadro.marcas}
          setas={quadro.setas ?? SEM_SETAS}
        />
      }
    >
      <Passeio quadros={exemplo.quadros} onde={onde} aoIr={ir} />
      <div className="topo-da-aula">
        <p className="titulo">{licao.nome}</p>
        {aoFechar ? (
          <button type="button" className="ligacao" onClick={aoFechar}>
            Fechar
          </button>
        ) : (
          <a className="ligacao" href={licao.voltar.href}>
            {licao.voltar.nome}
          </a>
        )}
      </div>
      <div className="fala alta" aria-live="polite">
        <PeaoProfessor
          humor={fim && !exemplo.pergunta ? 'contente' : onde ? 'normal' : 'pensando'}
        />
        <div>
          <p className="titulo">{quadro.san ?? (onde ? 'Repare' : 'A ideia')}</p>
          {onde === 0 && licao.resumo !== quadro.texto && <p>{licao.resumo}</p>}
          <p>{quadro.texto}</p>
          {fim && exemplo.depois && (
            <p className="depois">
              {!licao.fonte && <b>E agora? </b>}
              {exemplo.depois}
            </p>
          )}
        </div>
      </div>
      {licao.exemplos.length > 1 && (
        <div className="opcoes trilho" role="group" aria-label="Exemplos">
          {licao.exemplos.map((e, i) => (
            <button
              key={e.id}
              type="button"
              className="opcao"
              aria-pressed={i === qual}
              onClick={() => {
                setQual(i);
                setOnde(0);
              }}
            >
              {e.nome}
            </button>
          ))}
        </div>
      )}
      <div className="acoes rodape">
        <button type="button" className="b" disabled={!onde} onClick={() => ir(onde - 1)}>
          Voltar
        </button>
        {!fim ? (
          <button type="button" className="b forte" onClick={() => ir(onde + 1)}>
            Avançar
          </button>
        ) : exemplo.pergunta ? (
          <button type="button" className="b forte" onClick={() => setOnde(onde + 1)}>
            Agora você
          </button>
        ) : aoFechar ? (
          <button type="button" className="b forte" onClick={aoFechar}>
            Voltar ao treino
          </button>
        ) : (
          <a className="b forte" href={praticar}>
            {licao.praticar.nome}
          </a>
        )}
      </div>
      {licao.blocos.map(({ titulo, itens }) => (
        <section key={titulo} className="bloco">
          <h2>{titulo}</h2>
          <ul>
            {itens.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </section>
      ))}
      {licao.fonte && (
        <a className="ligacao direto" href={licao.fonte} target="_blank" rel="noreferrer">
          Fonte dos lances: Wikipédia
        </a>
      )}
      {!aoFechar && !fim && !licao.fonte && (
        <a className="ligacao direto" href={praticar}>
          Já entendi: {licao.praticar.nome.toLowerCase().replace('stockfish', 'Stockfish')}
        </a>
      )}
    </Mesa>
  );
}
