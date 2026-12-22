import type { LivroDeNomes } from '@xadrez/content';
import {
  type Avaliacao,
  chance,
  type Cor,
  dicas,
  habilidadeDoComentario,
  provasDaPartida,
  HABITOS,
  linhaEmPortugues,
  type Partida,
  planoPorId,
} from '@xadrez/core';
import { PeaoProfessor } from '@xadrez/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { banco, gravarEvento, guardarProvas, partidaDe, type Registro } from '../dados/banco.ts';
import { nomeDoRival } from '../dados/exportar.ts';
import { usePreferencias } from '../dados/preferencias.ts';
import { Lances } from '../jogo/Lances.tsx';
import { avaliar, avaliarPartida } from '../revisao/avaliar.ts';
import { Grafico } from '../revisao/Grafico.tsx';
import { CLASSES, EM_DESTAQUE, montarRevisao, type Revisao } from '../revisao/montar.ts';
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
    Promise.all([
      avaliarPartida(registro.id, partida, setFeitas, parar.signal),
      import('@xadrez/content/nomes-de-aberturas.json'),
    ]).then(
      ([avaliacoes, livro]) =>
        !parar.signal.aborted && setPronta({ avaliacoes, livro: livro.default as LivroDeNomes }),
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
    if (!registro.fim) return;
    const provas = provasDaPartida({
      id: registro.id,
      partida,
      avaliacoes,
      lances: revisao.lances,
      cor,
      fim: registro.fim,
      ritmo: registro.ritmo,
      relogios: registro.relogios,
      comAjuda: registro.modo === 'professor' || registro.voltados > 0,
      quando: registro.atualizada,
    });
    void guardarProvas(registro.id, provas);
  }, [registro, partida, avaliacoes, revisao, cor]);
  const [modo, setModo] = useState<Modo>({ tela: props.lance ? 'lances' : 'resumo' });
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
    setVendo(Math.min(partida.lances.length, Math.max(0, n)));
    setModo({ tela: 'lances' });
  };
  const atual = revisao.lances[vendo - 1];
  const melhor = vendo > 0 ? avaliacoes[vendo - 1]?.[0]?.lances : undefined;
  const mostraMelhor = !!atual && atual.lance.perda > 5 && !!melhor?.length;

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
          marcas={modo.tela === 'lances' ? (atual?.comentario?.casas ?? SEM_CASAS) : SEM_CASAS}
        />
      }
    >
      {modo.tela === 'resumo' ? (
        <Resumo registro={registro} revisao={revisao} />
      ) : (
        <div className="fala" aria-live="polite">
          <PeaoProfessor humor={atual && atual.lance.perda > 10 ? 'alerta' : 'normal'} />
          <div>
            {atual ? (
              <>
                <p className="classe" data-tom={CLASSES[atual.lance.classe].tom}>
                  <span aria-hidden="true">{CLASSES[atual.lance.classe].sinal}</span>{' '}
                  {CLASSES[atual.lance.classe].nome}
                </p>
                <p>{atual.comentario?.texto}</p>
                {mostraMelhor && (
                  <details key={vendo}>
                    <summary>Ver o melhor lance</summary>
                    <p>
                      {linhaEmPortugues(
                        partida.posicoes[vendo - 1] as never,
                        melhor.slice(0, 5),
                      ).join(' ')}
                    </p>
                  </details>
                )}
              </>
            ) : (
              <p>Posição inicial.</p>
            )}
          </div>
        </div>
      )}
      <Grafico
        lances={revisao.lances.map((l) => l.lance)}
        vendo={vendo}
        momentos={revisao.momentos}
        aoVer={ver}
      />
      <Lances
        lances={partida.lances}
        vendo={vendo}
        aoVer={ver}
        sinais={revisao.lances.map(({ lance }) =>
          EM_DESTAQUE.has(lance.classe) ? CLASSES[lance.classe] : null,
        )}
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
        <a className="b" href={`#/partida/${registro.id}`}>
          Sair
        </a>
      </div>
      {revisao.momentos.length > 0 ? (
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

function Mesa(props: {
  solta?: boolean;
  titulo: string;
  tabuleiro: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mesa revisao">
      <h1 className="oculto">{props.titulo}</h1>
      <div className="tab-e-lados">
        <div className="area-do-tabuleiro">{props.tabuleiro}</div>
      </div>
      <div className="painel" data-solta={props.solta}>
        {props.children}
      </div>
    </div>
  );
}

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
  const { lance, comentario } = revisao.lances[indice] as Revisao['lances'][number];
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
      <p>
        Na partida, {jogado}:{' '}
        {comentario
          ? minuscula(comentario.texto)
          : `perdeu ${Math.round(lance.perda)} pontos de chance.`}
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
            marcas={resolvido ? (comentario?.casas ?? SEM_CASAS) : SEM_CASAS}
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
        Momento {props.numero} de {props.total}, lance {Math.floor(indice / 2) + 1}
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
