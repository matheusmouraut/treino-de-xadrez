import {
  chaveDaPosicao,
  type LancesDosJogadores,
  lancesDosJogadores,
  type LivroDeNomes,
  personagensPara,
  reconhecerAbertura,
} from '@xadrez/content';
import {
  type Avaliacao,
  categoria,
  chance,
  chaveDoExplorador,
  type Continuacao,
  type Cor,
  type Explorador,
  lancesLegais,
  lerParaAnalisar,
  linhaEmPortugues,
  paraPgn,
  Partida,
} from '@xadrez/core';
import { useEffect, useMemo, useState } from 'react';
import { banco, forcaEm, partidaDe, salvarPartida } from '../dados/banco.ts';
import { lerExplorador } from '../dados/estatisticas.ts';
import { type Busca, preferir, type SetasDoMotor, usePreferencias } from '../dados/preferencias.ts';
import { novoRegistro } from '../jogo/controle.ts';
import { Lances } from '../jogo/Lances.tsx';
import { motores } from '../motores/index.ts';
import { abrirJogadores, abrirLivro } from '../revisao/provar.ts';
import { irPara } from '../rotas.ts';
import { tocar } from '../sons.ts';
import { Mesa } from '../tabuleiro/Mesa.tsx';
import { Promocao } from '../tabuleiro/Promocao.tsx';
import { Tabuleiro } from '../tabuleiro/Tabuleiro.tsx';
import { BarraDePlacar } from './Estatisticas.tsx';

/** De onde vem a posição: uma partida gravada ou uma FEN no endereço. */
export type OrigemDaAnalise =
  { tipo: 'vazia' } | { tipo: 'partida'; id: string; lance: number } | { tipo: 'fen'; fen: string };

/** A busca para no que vier primeiro: a profundidade ou o tempo. */
const BUSCAS: Record<Busca, { nome: string; profundidade: number; tetoMs: number }> = {
  rapida: { nome: 'Rápida, até 2 segundos', profundidade: 16, tetoMs: 2000 },
  normal: { nome: 'Normal, até 8 segundos', profundidade: 24, tetoMs: 8000 },
  funda: { nome: 'Funda, até 30 segundos', profundidade: 32, tetoMs: 30_000 },
};
const NOMES_DAS_SETAS: Record<SetasDoMotor, string> = {
  nenhuma: 'Nenhuma',
  melhor: 'Melhor lance',
  todas: 'Todas as linhas',
};
const QUANTAS_LINHAS = [1, 2, 3, 4, 5];
const SEM_SETAS: string[] = [];

export function Analise({ origem }: { origem: OrigemDaAnalise }) {
  const [comeco, setComeco] = useState<{ partida: Partida; vendo: number; cor: Cor } | null>(null);
  useEffect(() => {
    let vale = true;
    const abrir = async () => {
      if (origem.tipo === 'partida') {
        const registro = await banco.partidas.get(origem.id);
        // Partida em andamento não abre aqui: seria consultar o motor no meio do jogo.
        if (registro?.fim) {
          const partida = partidaDe(registro);
          const vendo = Math.min(origem.lance, partida.ucis.length);
          return { partida, vendo, cor: registro.cor };
        }
      }
      const partida = (origem.tipo === 'fen' && lerParaAnalisar(origem.fen)) || Partida.nova();
      return { partida, vendo: 0, cor: partida.vez };
    };
    void abrir().then((c) => vale && setComeco(c));
    return () => {
      vale = false;
    };
  }, [origem]);
  if (!comeco) return <p className="pagina">Abrindo</p>;
  return <Mexer {...comeco} />;
}

/** Avalia a posição mostrada, cada vez mais fundo, enquanto ela continuar na tela. */
function useMotor(partida: Partida, ligado: boolean, quantas: number, busca: Busca) {
  const [achado, setAchado] = useState<{
    de: Partida;
    linhas: Avaliacao;
    profundidade: number;
  } | null>(null);
  const [pensando, setPensando] = useState(false);
  const [falhou, setFalhou] = useState(false);
  useEffect(() => {
    if (!ligado || partida.fim()) return;
    // Mudar de posição interrompe a busca: a seguinte começa na hora.
    const parada = new AbortController();
    const { signal: sinal } = parada;
    const pensar = async () => {
      setPensando(true);
      const motor = await motores.stockfish();
      const { profundidade, tetoMs } = BUSCAS[busca];
      await motor.analisar({
        fenInicial: partida.fenInicial,
        lances: partida.ucis,
        linhas: quantas,
        tetoMs,
        profundidade,
        sinal,
        aoAchar: (linhas, profundidade) => {
          if (!sinal.aborted) setAchado({ de: partida, linhas, profundidade });
        },
      });
      if (sinal.aborted) return;
      setPensando(false);
      setFalhou(false);
    };
    // Quem passa os lances depressa não enche a fila do motor.
    const espera = setTimeout(
      () => void pensar().catch(() => !sinal.aborted && setFalhou(true)),
      150,
    );
    return () => {
      clearTimeout(espera);
      parada.abort();
    };
  }, [partida, ligado, quantas, busca]);
  return { achado: achado?.de === partida ? achado : null, falhou, pensando };
}

/** Do lado das brancas, em peões: "+0,8", "−1,2" ou "mate em 3". */
function escreverNota(nota: Avaliacao[number]['nota'], vez: Cor): string {
  const lado = vez === 'white' ? 1 : -1;
  if ('mate' in nota) {
    const quem = nota.mate * lado > 0 ? 'brancas' : 'pretas';
    return `mate em ${Math.abs(nota.mate)}, ${quem}`;
  }
  const valor = (nota.cp * lado) / 100;
  const sinal = valor > 0 ? '+' : valor < 0 ? '−' : '';
  return `${sinal}${Math.abs(valor).toFixed(1).replace('.', ',')}`;
}

/** "12...Cf6 13.d4 Bg7", com o número da posição mostrada. */
function numerar(partida: Partida, lances: readonly string[]): string {
  const { fullmoves, turn } = partida.posicao;
  const passo = turn === 'white' ? 0 : 1;
  return linhaEmPortugues(partida.posicao, lances)
    .map((san, i) => {
      const numero = fullmoves + Math.floor((i + passo) / 2);
      if ((i + passo) % 2 === 0) return `${numero}.${san}`;
      return i ? san : `${numero}...${san}`;
    })
    .join(' ');
}

function Mexer(props: { partida: Partida; vendo: number; cor: Cor }) {
  const {
    coordenadas,
    destinos: mostrarDestinos,
    linhasDoMotor,
    busca,
    setasDoMotor,
  } = usePreferencias();
  const [partida, setPartida] = useState(props.partida);
  const [vendo, setVendo] = useState(props.vendo);
  const [lado, setLado] = useState<Cor>(props.cor);
  const [ligado, setLigado] = useState(true);
  const [promocao, setPromocao] = useState<{ de: string; para: string } | null>(null);
  const [versao, setVersao] = useState(0);
  const [colado, setColado] = useState('');
  const [recado, setRecado] = useState('');
  const [livro, setLivro] = useState<LivroDeNomes | null>(null);
  const [minhas, setMinhas] = useState<Explorador | null>(null);
  const [jogadores, setJogadores] = useState<LancesDosJogadores | null>(null);
  useEffect(() => {
    let vale = true;
    void abrirLivro().then((l) => vale && setLivro(l));
    void lerExplorador().then((e) => vale && setMinhas(e));
    // Sem internet na primeira vez, o explorador segue com os nomes e as partidas da pessoa.
    void abrirJogadores().then(
      (j) => vale && setJogadores(j),
      () => {},
    );
    return () => {
      vale = false;
    };
  }, []);

  const mostrada = useMemo(() => partida.ate(vendo), [partida, vendo]);
  const destinos = useMemo(() => mostrada.destinos() as Map<string, string[]>, [mostrada]);
  const abertura = useMemo(
    () => (livro ? reconhecerAbertura(mostrada, livro) : null),
    [livro, mostrada],
  );
  const { achado, falhou, pensando } = useMotor(mostrada, ligado, linhasDoMotor, busca);
  const fim = mostrada.fim();
  const primeira = achado?.linhas[0];
  const daVez = primeira ? chance(primeira.nota) : 50;
  const brancas = mostrada.vez === 'white' ? daVez : 100 - daVez;
  const setas = useMemo(() => {
    if (!ligado || !achado || setasDoMotor === 'nenhuma') return SEM_SETAS;
    const quais = achado.linhas.slice(0, setasDoMotor === 'todas' ? linhasDoMotor : 1);
    return quais.flatMap((l) => l.lances.slice(0, 1));
  }, [ligado, achado, setasDoMotor, linhasDoMotor]);

  const ir = (n: number) => {
    setPromocao(null);
    setVendo(Math.min(partida.ucis.length, Math.max(0, n)));
  };
  /** O mesmo lance de antes só avança. Outro começa uma linha nova a partir daqui. */
  const jogar = (...ucis: string[]) => {
    const nova = ucis.reduce((p, uci) => p.jogar(uci), mostrada);
    setPromocao(null);
    tocar(nova.lances.at(-1)?.captura ? 'captura' : 'lance');
    if (!nova.ucis.every((uci, i) => partida.ucis[i] === uci)) setPartida(nova);
    setVendo(nova.ucis.length);
  };
  const trocar = (nova: Partida) => {
    setPartida(nova);
    setVendo(nova.ucis.length);
    setPromocao(null);
  };
  const abrir = () => {
    const lida = lerParaAnalisar(colado);
    if (!lida) return setRecado('Não reconheci. Cole uma FEN, um PGN ou os lances.');
    trocar(lida);
    setColado('');
    setRecado(lida.ucis.length ? 'Lances abertos no tabuleiro.' : 'Posição aberta.');
  };
  const copiar = async (texto: string, oQue: string) => {
    try {
      await navigator.clipboard.writeText(texto);
      setRecado(`${oQue} na área de transferência.`);
    } catch {
      // Sem permissão para copiar: deixa o texto à vista, para copiar à mão.
      setColado(texto);
      setRecado('Não consegui copiar. O texto está no campo.');
    }
  };
  const daInicial = partida.fenInicial === Partida.nova().fenInicial;
  const jogarDaqui = async () => {
    const forca = await forcaEm(categoria(null));
    const rating = Math.min(2800, Math.max(400, Math.round(forca.rating / 100) * 100));
    // Mestre com força de iniciante estranha aqui: o convite é para um rival do nível.
    const daForca = personagensPara(rating);
    const personagem = daForca.find((p) => !p.quem) ?? daForca[0];
    if (!personagem) return;
    const registro = {
      ...novoRegistro({
        personagem: personagem.id,
        rating,
        cor: mostrada.vez,
        ritmo: null,
        modo: 'livre',
        ...(!daInicial && { inicial: partida.fenInicial }),
      }),
      lances: mostrada.ucis,
      gastos: mostrada.ucis.map(() => 0),
    };
    await salvarPartida(registro);
    irPara(`partida/${registro.id}`);
  };

  return (
    <Mesa
      solta
      titulo="Tabuleiro de análise"
      tabuleiro={
        <>
          <Tabuleiro
            fen={mostrada.fen}
            orientacao={lado}
            vez={mostrada.vez}
            xeque={mostrada.posicao.isCheck()}
            ultimo={mostrada.ucis.at(-1)}
            minhaCor={promocao ? undefined : mostrada.vez}
            destinos={destinos}
            aoJogar={(de, para) =>
              mostrada.ehPromocao(de, para) ? setPromocao({ de, para }) : jogar(de + para)
            }
            coordenadas={coordenadas}
            mostrarDestinos={mostrarDestinos}
            setas={setas}
            versao={versao}
          />
          {promocao && (
            <Promocao
              casa={promocao.para}
              cor={mostrada.vez}
              orientacao={lado}
              aoEscolher={(letra) => jogar(promocao.de + promocao.para + letra)}
              aoCancelar={() => {
                setPromocao(null);
                setVersao(versao + 1);
              }}
            />
          )}
        </>
      }
    >
      <div className="topo-da-aula">
        <p className="titulo">{abertura?.nome ?? 'Análise'}</p>
        <button
          type="button"
          className="ligacao"
          aria-pressed={ligado}
          onClick={() => setLigado(!ligado)}
        >
          {ligado ? 'Esconder motor' : 'Mostrar motor'}
        </button>
      </div>
      <div className="motor" aria-live="polite" aria-busy={pensando}>
        {fim ? (
          <p>
            Fim de jogo: {fim.motivo}, {fim.resultado}.
          </p>
        ) : !ligado ? (
          <p className="suave">Pense primeiro. O motor está escondido.</p>
        ) : falhou ? (
          <p role="alert">O motor não carregou. Confira a internet.</p>
        ) : (
          <>
            <div className="balanca" aria-hidden="true">
              <i style={{ width: `${brancas}%` }} />
            </div>
            <ol>
              {(achado?.linhas ?? []).slice(0, linhasDoMotor).map((l) => (
                <li key={l.lances[0]}>
                  <button type="button" onClick={() => jogar(...l.lances.slice(0, 1))}>
                    <b>{escreverNota(l.nota, mostrada.vez)}</b>
                    <span>{numerar(mostrada, l.lances.slice(0, 8))}</span>
                  </button>
                </li>
              ))}
            </ol>
            <p className="suave">{achado ? `Profundidade ${achado.profundidade}` : 'Calculando'}</p>
          </>
        )}
      </div>
      {ligado && <Ajustes />}
      <Lances
        lances={partida.lances}
        primeiro={partida.posicoes[0]?.fullmoves ?? 1}
        vendo={vendo}
        aoVer={ir}
      />
      <div className="acoes">
        <button
          type="button"
          className="b"
          aria-label="Lance anterior"
          disabled={!vendo}
          onClick={() => ir(vendo - 1)}
        >
          ◀
        </button>
        <button
          type="button"
          className="b"
          aria-label="Próximo lance"
          disabled={vendo === partida.ucis.length}
          onClick={() => ir(vendo + 1)}
        >
          ▶
        </button>
        <button
          type="button"
          className="b"
          onClick={() => setLado(lado === 'white' ? 'black' : 'white')}
        >
          Girar
        </button>
        <button type="button" className="b" onClick={() => trocar(Partida.nova())}>
          Limpar
        </button>
      </div>
      <TabelaDeLances
        partida={mostrada}
        livro={livro}
        minhas={minhas}
        jogadores={jogadores}
        aoJogar={jogar}
      />
      <section className="bloco">
        <h2>Abrir e levar</h2>
        <form
          className="guardar-linha"
          onSubmit={(e) => {
            e.preventDefault();
            abrir();
          }}
        >
          <label htmlFor="colar">Cole uma FEN, um PGN ou lances</label>
          <textarea
            id="colar"
            className="campo"
            rows={3}
            spellCheck={false}
            value={colado}
            onChange={(e) => setColado(e.target.value)}
          />
          <p role="status" className="suave">
            {recado}
          </p>
          <div className="opcoes">
            <button type="submit" className="b" disabled={!colado.trim()}>
              Abrir
            </button>
            <button
              type="button"
              className="b"
              onClick={() => void copiar(mostrada.fen, 'FEN copiada')}
            >
              Copiar FEN
            </button>
            <button
              type="button"
              className="b"
              disabled={!partida.ucis.length}
              onClick={() =>
                void copiar(
                  paraPgn(partida, {
                    brancas: '?',
                    pretas: '?',
                    data: new Date(),
                    evento: 'Análise',
                    fim: partida.fim(),
                  }),
                  'PGN copiado',
                )
              }
            >
              Copiar PGN
            </button>
          </div>
        </form>
      </section>
      <a className="b" href={`#/biblioteca/posicao/${encodeURIComponent(mostrada.fen)}`}>
        Procurar esta posição nos livros
      </a>
      {!fim && (
        <button type="button" className="b" onClick={() => void jogarDaqui()}>
          Jogar daqui contra um bot
        </button>
      )}
    </Mesa>
  );
}

/** O que o motor mostra. Fica guardado no aparelho. */
function Ajustes() {
  const { linhasDoMotor, busca, setasDoMotor } = usePreferencias();
  return (
    <details className="ajustes-do-motor">
      <summary>Ajustar o motor</summary>
      <label>
        Linhas
        <select
          className="campo"
          value={linhasDoMotor}
          onChange={(e) => preferir({ linhasDoMotor: Number(e.target.value) })}
        >
          {QUANTAS_LINHAS.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
      <label>
        Busca
        <select
          className="campo"
          value={busca}
          onChange={(e) => preferir({ busca: e.target.value as Busca })}
        >
          {Object.entries(BUSCAS).map(([id, { nome }]) => (
            <option key={id} value={id}>
              {nome}
            </option>
          ))}
        </select>
      </label>
      <label>
        Setas
        <select
          className="campo"
          value={setasDoMotor}
          onChange={(e) => preferir({ setasDoMotor: e.target.value as SetasDoMotor })}
        >
          {Object.entries(NOMES_DAS_SETAS).map(([id, nome]) => (
            <option key={id} value={id}>
              {nome}
            </option>
          ))}
        </select>
      </label>
    </details>
  );
}

const MOSTRAR = 6;

const porcento = (parte: number) =>
  parte > 0 && parte < 0.01 ? 'menos de 1%' : `${Math.round(parte * 100)}%`;
/** "1200 a 1799", pelo começo de cada faixa. */
const nomeDaFaixa = (faixas: readonly number[], i: number) => {
  const proxima = faixas[i + 1];
  if (!i) return `Abaixo de ${proxima}`;
  return proxima ? `${faixas[i]} a ${proxima - 1}` : `${faixas[i]} ou mais`;
};
const nomeDoMes = (mes: string) =>
  new Date(`${mes}-15T12:00`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

/**
 * Explorador: o que os outros jogam daqui, o que a pessoa já jogou e quais lances levam a aberturas
 * com nome.
 */
function TabelaDeLances(props: {
  partida: Partida;
  livro: LivroDeNomes | null;
  minhas: Explorador | null;
  jogadores: LancesDosJogadores | null;
  aoJogar: (uci: string) => void;
}) {
  const { partida, livro, minhas, jogadores, aoJogar } = props;
  const { faixaDoExplorador: faixa } = usePreferencias();
  const [todos, setTodos] = useState(false);
  const linhas = useMemo(() => {
    if (!livro || !minhas) return null;
    const feitos = new Map(
      minhas.get(chaveDoExplorador(partida.fen))?.map((c): [string, Continuacao] => [c.uci, c]),
    );
    const dosOutros = new Map(
      (jogadores ? lancesDosJogadores(jogadores, partida.fen, faixa) : []).map((l) => [l.uci, l]),
    );
    return lancesLegais(partida.posicao)
      .flatMap((uci) => {
        const depois = partida.jogar(uci);
        const indice = livro.posicoes[chaveDaPosicao(depois.fen)];
        const minha = feitos.get(uci);
        const outros = dosOutros.get(uci);
        if (indice === undefined && !minha && !outros) return [];
        const nome = indice === undefined ? null : (livro.nomes[indice]?.slice(4) ?? 'Teoria');
        // Lance com mais respostas conhecidas é o mais estudado: vem antes.
        const ramos =
          indice === undefined
            ? 0
            : lancesLegais(depois.posicao).filter(
                (r) => livro.posicoes[chaveDaPosicao(depois.jogar(r).fen)] !== undefined,
              ).length;
        const san = linhaEmPortugues(partida.posicao, [uci])[0] ?? uci;
        return [{ uci, nome, minha, outros, san, ramos }];
      })
      .sort(
        (a, b) =>
          (b.outros?.vezes ?? 0) - (a.outros?.vezes ?? 0) ||
          (b.minha?.vezes ?? 0) - (a.minha?.vezes ?? 0) ||
          b.ramos - a.ramos,
      );
  }, [partida, livro, minhas, jogadores, faixa]);
  if (!linhas) return null;
  return (
    <section className="bloco explorador">
      <h2>Explorador</h2>
      {jogadores && (
        <label>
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
            {jogadores.faixas.map((_, i) => (
              <option key={i} value={i}>
                {nomeDaFaixa(jogadores.faixas, i)}
              </option>
            ))}
          </select>
        </label>
      )}
      {linhas.length ? (
        <>
          <ul>
            {linhas
              .slice(0, todos ? undefined : MOSTRAR)
              .map(({ uci, san, nome, minha, outros }) => (
                <li key={uci}>
                  <button type="button" onClick={() => aoJogar(uci)}>
                    <b>{san}</b>
                    <span>
                      {nome ?? <span className="suave">Fora da teoria</span>}
                      {outros && (
                        <span className="dos-jogadores">
                          <span aria-hidden="true">
                            <i data-de="brancas" style={{ flexGrow: outros.brancas }} />
                            <i data-de="empates" style={{ flexGrow: outros.empates }} />
                            <i data-de="pretas" style={{ flexGrow: outros.pretas }} />
                          </span>
                          <span className="suave">
                            {porcento(outros.parte)} jogam. Brancas vencem{' '}
                            {porcento(outros.brancas / outros.vezes)}, pretas{' '}
                            {porcento(outros.pretas / outros.vezes)}
                            {/* Com poucas partidas, a porcentagem engana: diz quantas foram. */}
                            {outros.vezes < 100 && `, em ${outros.vezes} partidas`}
                          </span>
                        </span>
                      )}
                      {minha && (
                        <>
                          <span className="suave">Você:</span>
                          <BarraDePlacar placar={minha} />
                        </>
                      )}
                    </span>
                  </button>
                </li>
              ))}
          </ul>
          {!todos && linhas.length > MOSTRAR && (
            <button type="button" className="b" onClick={() => setTodos(true)}>
              Mostrar os {linhas.length}
            </button>
          )}
        </>
      ) : (
        <p className="suave">Poucas partidas passam por aqui, e nenhuma é sua.</p>
      )}
      <p className="suave">
        {jogadores &&
          `Frequências de ${jogadores.partidas.reduce((s, n) => s + n, 0).toLocaleString('pt-BR')} partidas do Lichess, de ${nomeDoMes(jogadores.mes)}, sem bala. O rating é o do Lichess. `}
        Os nomes são da base do Lichess. Lance comum nem sempre é o melhor.
      </p>
    </section>
  );
}
