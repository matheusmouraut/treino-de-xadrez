import { aulaDoAssunto, type LivroDeNomes } from '@xadrez/content';
import {
  type Avaliacao,
  chance,
  type Cor,
  dicas,
  habilidadeDoComentario,
  HABITOS,
  linhaEmPortugues,
  type Partida,
  planoPorId,
} from '@xadrez/core';
import { PeaoProfessor } from '@xadrez/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { banco, gravarEvento, partidaDe, type Registro } from '../dados/banco.ts';
import { nomeDoRival } from '../dados/exportar.ts';
import { usePreferencias } from '../dados/preferencias.ts';
import { Lances } from '../jogo/Lances.tsx';
import { avaliar, avaliarPartida } from '../revisao/avaliar.ts';
import { Grafico } from '../revisao/Grafico.tsx';
import { CLASSES, emDestaque, ORDEM } from '../revisao/classes.ts';
import { montarRevisao, type Revisao } from '../revisao/montar.ts';
import { NomeDaClasse, Selo } from '../revisao/Selo.tsx';
import { abrirLivro, provar } from '../revisao/provar.ts';
import { Mesa } from '../tabuleiro/Mesa.tsx';
import { Promocao } from '../tabuleiro/Promocao.tsx';
import { Tabuleiro } from '../tabuleiro/Tabuleiro.tsx';
import { textoDoFim } from '../textos.ts';

type Inicio = { lance: number | undefined };

export function TelaDaRevisao({ id, lance }: { id: string } & Inicio) {
  const registro = useLiveQuery(async () => (await banco.partidas.get(id)) ?? null, [id]);
  if (registro === undefined) return <p className="pagina">Abrindo a partida</p>;
  if (!registro?.fim) {
    return (
      <div className="pagina">
        <h1>{registro ? 'Partida em andamento' : 'Partida não encontrada'}</h1>
        <p>
          {registro
            ? 'A revisão abre quando a partida terminar.'
            : 'Ela não está neste aparelho. Pode ter sido apagada.'}
        </p>
        <a className="b" href={registro ? `#/partida/${id}` : '#/perfil'}>
          {registro ? 'Voltar à partida' : 'Ir para o Perfil'}
        </a>
      </div>
    );
  }
  return <Preparar registro={registro} lance={lance} />;
}

/** Roda o motor posição por posição e mostra quanto falta. */
function Preparar({ registro, lance }: { registro: Registro } & Inicio) {
  const partida = useMemo(() => partidaDe(registro), [registro]);
  const [feitas, setFeitas] = useState(0);
  const [pronta, setPronta] = useState<{ avaliacoes: Avaliacao[]; livro: LivroDeNomes } | null>(
    null,
  );
  const [falhou, setFalhou] = useState(false);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    const parar = new AbortController();
    Promise.all([avaliarPartida(registro.id, partida, setFeitas, parar.signal), abrirLivro()]).then(
      ([avaliacoes, livro]) => !parar.signal.aborted && setPronta({ avaliacoes, livro }),
      () => !parar.signal.aborted && setFalhou(true),
    );
    return () => parar.abort();
  }, [registro.id, partida, tentativa]);

  if (pronta) return <Rever registro={registro} partida={partida} lance={lance} {...pronta} />;
  return (
    <div className="pagina esperando">
      <h1>Revisão</h1>
      <PeaoProfessor humor={falhou ? 'alerta' : 'pensando'} />
      {falhou ? (
        <>
          <p role="alert">
            {navigator.onLine
              ? 'O motor de análise não carregou.'
              : 'Sem internet, e o motor de análise ainda não foi baixado.'}
          </p>
          <button
            type="button"
            className="b forte"
            onClick={() => {
              setFalhou(false);
              setTentativa(tentativa + 1);
            }}
          >
            Tentar de novo
          </button>
        </>
      ) : (
        <label>
          Avaliando a posição {Math.min(feitas + 1, partida.posicoes.length)} de{' '}
          {partida.posicoes.length}
          <progress value={feitas} max={partida.posicoes.length} />
        </label>
      )}
      <a className="ligacao" href={`#/partida/${registro.id}`}>
        Voltar à partida
      </a>
    </div>
  );
}

type Modo = { tela: 'resumo' } | { tela: 'lances' } | { tela: 'momento'; qual: number };

function Rever(props: {
  registro: Registro;
  partida: Partida;
  avaliacoes: Avaliacao[];
  livro: LivroDeNomes;
  lance: number | undefined;
}) {
  const { registro, partida, avaliacoes, livro } = props;
  const { cor } = registro;
  const revisao = useMemo(
    () => montarRevisao(partida, avaliacoes, cor, livro),
    [partida, avaliacoes, cor, livro],
  );
  useEffect(() => {
    void provar(registro, partida, avaliacoes, revisao);
  }, [registro, partida, avaliacoes, revisao]);
  const [modo, setModo] = useState<Modo>({ tela: props.lance ? 'lances' : 'resumo' });
  const [aberto, setAberto] = useState(false);
  const [vendo, setVendo] = useState(Math.min(partida.lances.length, props.lance ?? Infinity));

  if (modo.tela === 'momento') {
    const indice = revisao.momentos[modo.qual] as number;
    return (
      <Momento
        key={indice}
        registro={registro}
        partida={partida}
        indice={indice}
        numero={modo.qual + 1}
        total={revisao.momentos.length}
        avaliacoes={avaliacoes}
        revisao={revisao}
        aoSeguir={() =>
          setModo(
            modo.qual + 1 < revisao.momentos.length
              ? { tela: 'momento', qual: modo.qual + 1 }
              : { tela: 'resumo' },
          )
        }
        aoSair={() => setModo({ tela: 'resumo' })}
      />
    );
  }

  const ver = (n: number) => {
    setAberto(false);
    setVendo(Math.min(partida.lances.length, Math.max(0, n)));
    setModo({ tela: 'lances' });
  };
  const atual = revisao.lances[vendo - 1];
  const instrucao = atual?.instrucao;
  const melhor = instrucao?.melhor;
  const aula = aulaDoAssunto(instrucao?.assunto ?? null);

  return (
    <Mesa
      titulo={`Revisão da partida contra ${nomeDoRival(registro)}`}
      tabuleiro={
        <Tabuleiro
          fen={partida.fenEm(vendo)}
          orientacao={cor}
          vez={partida.posicoes[vendo]?.turn ?? 'white'}
          xeque={partida.posicoes[vendo]?.isCheck() ?? false}
          ultimo={partida.lances[vendo - 1]?.uci}
          marcas={modo.tela === 'lances' ? (instrucao?.casas ?? SEM_CASAS) : SEM_CASAS}
          setas={aberto && melhor ? [melhor.uci] : SEM_CASAS}
          selos={
            atual && modo.tela === 'lances'
              ? [{ casa: atual.lance.uci.slice(2, 4), classe: atual.lance.classe }]
              : undefined
          }
        />
      }
    >
      {modo.tela === 'resumo' ? (
        <Resumo registro={registro} revisao={revisao} />
      ) : (
        <div className="fala alta" aria-live="polite">
          <PeaoProfessor humor={atual && atual.lance.perda > 10 ? 'alerta' : 'normal'} />
          <div>
            {atual && instrucao ? (
              <>
                <p>
                  <Selo classe={atual.lance.classe} />
                  <NomeDaClasse classe={atual.lance.classe} san={instrucao.san} />
                </p>
                <p>{instrucao.porque}</p>
                {instrucao.regra && atual.lance.cor === cor && (
                  <p className="suave">
                    {instrucao.regra} {aula && <a href={`#/licao/teoria/${aula.id}`}>Ver a aula</a>}
                  </p>
                )}
                {melhor && (
                  <details key={vendo} onToggle={(e) => setAberto(e.currentTarget.open)}>
                    <summary>Ver o melhor lance</summary>
                    <p>
                      <b>{melhor.san}</b>. {melhor.porque}
                    </p>
                    <p className="suave">Linha do motor: {melhor.linha.join(' ')}</p>
                  </details>
                )}
              </>
            ) : (
              <p>Posição inicial.</p>
            )}
          </div>
        </div>
      )}
      <Grafico lances={revisao.lances.map((l) => l.lance)} vendo={vendo} aoVer={ver} />
      <Lances
        lances={partida.lances}
        vendo={vendo}
        aoVer={ver}
        sinais={revisao.lances.map(({ lance }) => emDestaque(lance.classe))}
      />
      <div className="acoes">
        <button
          type="button"
          className="b"
          aria-label="Lance anterior"
          disabled={vendo === 0}
          onClick={() => ver(vendo - 1)}
        >
          ◀
        </button>
        <button
          type="button"
          className="b"
          aria-label="Próximo lance"
          disabled={vendo === partida.lances.length}
          onClick={() => ver(vendo + 1)}
        >
          ▶
        </button>
        {modo.tela === 'lances' ? (
          <>
            <a className="b" href={`#/analise/partida/${registro.id}/${vendo}`}>
              Analisar
            </a>
            <button type="button" className="b" onClick={() => setModo({ tela: 'resumo' })}>
              Resumo
            </button>
          </>
        ) : (
          <a className="b" href={`#/partida/${registro.id}`}>
            Sair
          </a>
        )}
      </div>
      {modo.tela === 'lances' ? null : revisao.momentos.length > 0 ? (
        <button
          type="button"
          className="b forte"
          onClick={() => setModo({ tela: 'momento', qual: 0 })}
        >
          {revisao.momentos.length === 1
            ? 'Tentar de novo 1 momento decisivo'
            : `Tentar de novo ${revisao.momentos.length} momentos decisivos`}
        </button>
      ) : (
        <p className="suave">Nenhum lance seu custou mais de 10 pontos de chance em jogo aberto.</p>
      )}
    </Mesa>
  );
}

const SEM_CASAS: string[] = [];
const SEM_LINHAS: Avaliacao = [];

const porcento = (n: number | null) => (n === null ? 'sem lances' : `${Math.round(n)}%`);

function Resumo({ registro, revisao }: { registro: Registro; revisao: Revisao }) {
  const { abertura, licao, precisoes } = revisao;
  const planos = (registro.planos ?? []).flatMap(({ lance, plano }) => {
    const nome = planoPorId(plano)?.nome;
    return nome ? [`${nome}, no lance ${Math.floor(lance / 2) + 1}`] : [];
  });
  const rival: Cor = registro.cor === 'white' ? 'black' : 'white';
  return (
    <div className="resumo">
      <h2>{registro.fim && textoDoFim(registro.fim, registro.cor)}</h2>
      {licao && (
        <div className="licao">
          <p className="titulo">{HABITOS[licao.habito].nome}</p>
          <p>{HABITOS[licao.habito].conselho}</p>
          <p className="suave">
            {licao.vezes === 1 ? 'Aconteceu 1 vez' : `Aconteceu ${licao.vezes} vezes`} e foi o que
            mais custou nesta partida.
          </p>
        </div>
      )}
      <Contagem registro={registro} revisao={revisao} />
      <dl>
        <div>
          <dt>Sua precisão</dt>
          <dd>
            {porcento(precisoes[registro.cor])}, contra {porcento(precisoes[rival])}
          </dd>
        </div>
        {abertura.nome && (
          <div>
            <dt>Abertura</dt>
            <dd>
              {abertura.nome}, até o lance {Math.ceil(abertura.naTeoria / 2)}
            </dd>
          </div>
        )}
        {planos.length > 0 && (
          <div>
            <dt>Planos</dt>
            <dd>{planos.join('. ')}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}

/** Quantos lances de cada classe cada lado fez. */
function Contagem({ registro, revisao }: { registro: Registro; revisao: Revisao }) {
  const de = (cor: Cor, classe: string) =>
    revisao.lances.filter(({ lance }) => lance.cor === cor && lance.classe === classe).length;
  const rival: Cor = registro.cor === 'white' ? 'black' : 'white';
  const presentes = ORDEM.filter((c) => de('white', c) + de('black', c) > 0);
  const linhas: [string, Cor][] = [
    ['Você', registro.cor],
    ['Rival', rival],
  ];
  return (
    <table className="contagem">
      <caption className="oculto">Lances de cada classe</caption>
      <thead>
        <tr>
          <td />
          {presentes.map((classe) => (
            <th key={classe} scope="col" title={CLASSES[classe].nome}>
              <Selo classe={classe} comNome />
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {linhas.map(([nome, cor]) => (
          <tr key={cor}>
            <th scope="row">{nome}</th>
            {presentes.map((classe) => (
              <td key={classe}>{de(cor, classe)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Até quanto uma alternativa pode perder e ainda valer como resposta. */
const TOLERANCIA = 5;

function Momento(props: {
  registro: Registro;
  partida: Partida;
  indice: number;
  numero: number;
  total: number;
  avaliacoes: Avaliacao[];
  revisao: Revisao;
  aoSeguir: () => void;
  aoSair: () => void;
}) {
  const { registro, indice, avaliacoes, revisao } = props;
  const { cor } = registro;
  const antes = useMemo(() => props.partida.ate(indice), [props.partida, indice]);
  const { lance, comentario, instrucao } = revisao.lances[indice] as Revisao['lances'][number];
  const linhas = avaliacoes[indice] ?? SEM_LINHAS;
  const melhor = linhas[0]?.lances ?? SEM_CASAS;
  const passos = useMemo(() => dicas(antes.posicao, melhor), [antes, melhor]);
  const { coordenadas, destinos: mostrarDestinos } = usePreferencias();

  const [versao, setVersao] = useState(0);
  const [promocao, setPromocao] = useState<{ de: string; para: string } | null>(null);
  const [dadas, setDadas] = useState(0);
  const [tentativas, setTentativas] = useState(0);
  const [recado, setRecado] = useState<string | null>(null);
  const [conferindo, setConferindo] = useState(false);
  const [resolvido, setResolvido] = useState<{ partida: Partida; acertou: boolean } | null>(null);

  const jogado = linhaEmPortugues(antes.posicao, [lance.uci])[0];
  const destinos = useMemo(() => antes.destinos() as Map<string, string[]>, [antes]);
  const terminar = (partida: Partida, acertou: boolean, quantas: number) => {
    setResolvido({ partida, acertou });
    setRecado(null);
    void gravarEvento({
      tipo: 'momento-revisto',
      partidaId: registro.id,
      lance: indice,
      habito: comentario?.habito ?? null,
      habilidade: habilidadeDoComentario(comentario),
      acertou,
      tentativas: quantas,
      dicas: dadas,
    });
  };

  const tentar = async (uci: string) => {
    setPromocao(null);
    const depois = antes.jogar(uci);
    const feito = depois.lances.at(-1)?.uci ?? uci;
    const quantas = tentativas + 1;
    setTentativas(quantas);
    if (feito === melhor[0]) return terminar(depois, true, quantas);
    setConferindo(true);
    try {
      const resposta = await avaliar(depois);
      const topo = linhas[0] ? chance(linhas[0].nota) : lance.antes;
      const chegou = depois.posicao.isCheckmate()
        ? 100
        : resposta[0]
          ? 100 - chance(resposta[0].nota)
          : 50;
      const perda = topo - chegou;
      if (perda <= TOLERANCIA) return terminar(depois, true, quantas);
      const san = linhaEmPortugues(antes.posicao, [uci])[0];
      setRecado(
        feito === lance.uci
          ? `${san} foi o lance da partida. Procure outro.`
          : `${san} perde ${Math.round(perda)} pontos de chance. Tente outro.`,
      );
    } catch {
      setRecado('Não consegui conferir esse lance. Tente de novo.');
    } finally {
      setConferindo(false);
    }
    setVersao((v) => v + 1);
  };

  const mostrada = resolvido?.partida ?? antes;
  const explicacao = resolvido && (
    <>
      <p className="titulo">
        {!resolvido.acertou
          ? `A resposta é ${linhaEmPortugues(antes.posicao, melhor.slice(0, 1))[0]}`
          : resolvido.partida.lances.at(-1)?.uci === melhor[0]
            ? 'É o melhor lance'
            : 'Esse também resolve'}
      </p>
      {instrucao.melhor?.porque && (
        <p>
          {instrucao.melhor.san}: {minuscula(instrucao.melhor.porque)}
        </p>
      )}
      <p>
        Na partida, {jogado}: {minuscula(instrucao.porque)}
      </p>
      <p className="suave">
        Linha do motor: {linhaEmPortugues(antes.posicao, melhor.slice(0, 5)).join(' ')}
      </p>
    </>
  );

  return (
    <Mesa
      solta
      titulo={`Momento decisivo ${props.numero} de ${props.total}`}
      tabuleiro={
        <>
          <Tabuleiro
            fen={mostrada.fen}
            orientacao={cor}
            vez={mostrada.vez}
            xeque={mostrada.posicao.isCheck()}
            ultimo={mostrada.lances.at(-1)?.uci}
            minhaCor={resolvido || conferindo || promocao ? undefined : cor}
            destinos={destinos}
            aoJogar={(de, para) =>
              antes.ehPromocao(de, para) ? setPromocao({ de, para }) : void tentar(de + para)
            }
            coordenadas={coordenadas}
            mostrarDestinos={mostrarDestinos}
            versao={versao}
            marcas={resolvido ? instrucao.casas : SEM_CASAS}
          />
          {promocao && (
            <Promocao
              casa={promocao.para}
              cor={cor}
              orientacao={cor}
              aoEscolher={(letra) => void tentar(promocao.de + promocao.para + letra)}
              aoCancelar={() => {
                setPromocao(null);
                setVersao((v) => v + 1);
              }}
            />
          )}
        </>
      }
    >
      <p className="suave">
        Momento {props.numero} de {props.total}, lance {props.partida.posicoes[indice]?.fullmoves}
      </p>
      <div className="fala alta" aria-live="polite">
        <PeaoProfessor
          humor={resolvido ? (resolvido.acertou ? 'contente' : 'normal') : 'pensando'}
        />
        <div>
          {explicacao ?? (
            <>
              <p className="titulo">O que você jogaria aqui?</p>
              <p>
                {conferindo
                  ? 'Conferindo'
                  : (recado ??
                    `Na partida você jogou ${jogado} e perdeu ${Math.round(lance.perda)} pontos de chance.`)}
              </p>
              <ol className="dicas">
                {passos.slice(0, dadas).map((dica) => (
                  <li key={dica}>{dica}</li>
                ))}
              </ol>
            </>
          )}
        </div>
      </div>
      {resolvido ? (
        <button type="button" className="b forte" onClick={props.aoSeguir}>
          {props.numero < props.total ? 'Próximo momento' : 'Voltar ao resumo'}
        </button>
      ) : (
        <div className="acoes">
          <button type="button" className="b" onClick={props.aoSair}>
            Sair
          </button>
          <button
            type="button"
            className="b"
            disabled={conferindo}
            onClick={() => {
              if (dadas < 3) return setDadas(dadas + 1);
              terminar(antes.jogar(melhor[0] as string), false, tentativas);
            }}
          >
            {dadas < 3 ? `Dica ${dadas + 1} de 3` : 'Mostrar a resposta'}
          </button>
        </div>
      )}
    </Mesa>
  );
}

const minuscula = (texto: string) => texto.charAt(0).toLowerCase() + texto.slice(1);
