import { personagemPorId } from '@xadrez/content';
import { lancePorExtenso, lerLance } from '@xadrez/core';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  apagarPartida,
  banco,
  type Registro,
  salvarPartida,
  terminarPartida,
} from '../dados/banco.ts';
import { baixar, nomeDoRival, pgnDe } from '../dados/exportar.ts';
import { preferir, usePreferencias } from '../dados/preferencias.ts';
import { ControleDaPartida, novoRegistro, outraCor } from '../jogo/controle.ts';
import { escreverLance, Lances } from '../jogo/Lances.tsx';
import { grupoDe, proximaMesa } from '../jogo/simultanea.ts';
import { Lado } from '../jogo/Lado.tsx';
import { motores } from '../motores/index.ts';
import { CartaoDoPlano, EscolhaDoPlano, Explicacao, Fala } from '../professor/Professor.tsx';
import { useProfessor } from '../professor/useProfessor.ts';
import { emDestaque } from '../revisao/classes.ts';
import { irPara } from '../rotas.ts';
import { tocar } from '../sons.ts';
import { Promocao } from '../tabuleiro/Promocao.tsx';
import { Retrato } from '../tabuleiro/Retrato.tsx';
import { type SeloNaCasa, Tabuleiro } from '../tabuleiro/Tabuleiro.tsx';
import { textoDoFim } from '../textos.ts';

export function TelaDaPartida({ id }: { id: string }) {
  // Lê uma vez. Depois disso quem manda é o controle, e ele grava no banco.
  const lido = useLiveQuery(async () => (await banco.partidas.get(id)) ?? null, [id]);
  const [registro, setRegistro] = useState<Registro | null>(null);
  if (lido && !registro) setRegistro(lido);
  if (registro) return <Mesa registro={registro} />;
  if (lido === undefined) return <p className="pagina">Abrindo a partida</p>;
  return (
    <div className="pagina">
      <h1>Partida não encontrada</h1>
      <p>Ela não está neste aparelho. Pode ter sido apagada.</p>
      <a className="b" href="#/jogar">
        Ir para Jogar
      </a>
    </div>
  );
}

function Mesa({ registro }: { registro: Registro }) {
  const [controle] = useState(
    () =>
      new ControleDaPartida(registro, {
        motores,
        salvar: salvarPartida,
        terminar: terminarPartida,
        apagar: apagarPartida,
        semEspera: !!registro.simultanea,
      }),
  );
  const { situacao, partida, relogio, fim, recado } = useSyncExternalStore(
    controle.ouvir,
    controle.estado,
  );
  const preferencias = usePreferencias();
  const [vendoAntes, setVendoAntes] = useState<number | null>(null);
  const [girado, setGirado] = useState(false);
  const [anotando, setAnotando] = useState(false);
  const [promocao, setPromocao] = useState<{ de: string; para: string } | null>(null);
  const [pendente, setPendente] = useState<string | null>(null);
  const [versao, setVersao] = useState(0);
  const [digitado, setDigitado] = useState('');
  const [erroDigitado, setErroDigitado] = useState('');
  const [aviso, setAviso] = useState('');
  const menu = useRef<HTMLDialogElement>(null);

  const { cor } = registro;
  const rival = nomeDoRival(registro);
  const total = partida.lances.length;
  const vendo = Math.min(vendoAntes ?? total, total);
  const noFim = vendo === total;
  const mostrada = pendente ? partida.jogar(pendente) : partida;
  const posicao = pendente ? mostrada.posicao : partida.posicoes[vendo];
  const orientacao = girado ? outraCor(cor) : cor;
  const destinos = useMemo(() => partida.destinos() as Map<string, string[]>, [partida]);

  useEffect(() => {
    void controle.comecar();
    const sair = () => controle.suspender();
    addEventListener('pagehide', sair);
    return () => {
      removeEventListener('pagehide', sair);
      controle.suspender();
    };
  }, [controle]);

  const comProfessor = registro.modo === 'professor' && !fim;
  const [planoId, setPlanoId] = useState(() => registro.planos?.at(-1)?.plano ?? 'desenvolver');
  const { conselho, falas, classes, falhou } = useProfessor({
    ativo: comProfessor && situacao === 'sua-vez',
    partida,
    cor,
    planoId: planoId || null,
  });
  const [dadas, setDadas] = useState({ em: -1, quantas: 0 });
  const quantasDicas = dadas.em === total ? dadas.quantas : 0;
  const planos = useRef<HTMLDialogElement>(null);
  const explicacao = useRef<HTMLDialogElement>(null);
  const pedirDica = () => {
    setDadas({ em: total, quantas: quantasDicas + 1 });
    controle.anotar({ dicas: (controle.registro.dicas ?? 0) + 1 });
  };
  const seguirPlano = (id: string) => {
    setPlanoId(id);
    controle.anotar({
      planos: [...(controle.registro.planos ?? []), { lance: total, plano: id }],
    });
  };
  const marcas =
    falas?.aviso?.tipo === 'ameaca' && !preferencias.calado && !quantasDicas && noFim
      ? falas.aviso.casas
      : undefined;
  const falaDoProfessor = comProfessor && !preferencias.calado;
  // O último lance visto e, no fim, também o seu, se a peça ainda está lá.
  const selos = [vendo, noFim ? vendo - 1 : 0].flatMap((n): SeloNaCasa[] => {
    const [classe, uci] = [classes[n - 1], partida.lances[n - 1]?.uci];
    return classe && uci ? [{ casa: uci.slice(2, 4), classe }] : [];
  });
  if (selos[0]?.casa === selos[1]?.casa) selos.pop();

  const ultimoLance = partida.lances.at(-1);
  const tocados = useRef(total);
  useEffect(() => {
    if (total <= tocados.current || !ultimoLance) {
      tocados.current = total;
      return;
    }
    tocados.current = total;
    if (/[+#]$/.test(ultimoLance.san)) tocar('xeque');
    else tocar(ultimoLance.captura ? 'captura' : 'lance');
  }, [total, ultimoLance]);
  const terminou = !!fim;
  const jaEstavaNoFim = useRef(terminou);
  useEffect(() => {
    if (terminou && !jaEstavaNoFim.current) tocar('fim');
  }, [terminou]);

  // Simultânea: feito o lance, segue para a próxima mesa aberta.
  const grupo = registro.simultanea?.grupo;
  const mesas = useLiveQuery(() => (grupo ? grupoDe(grupo) : []), [grupo]);
  const seguinte = grupo && mesas ? proximaMesa(mesas, registro.id) : null;
  // Conta só os seus lances: a resposta do rival não cancela a passagem.
  const meus = partida.lances.filter((l) => l.cor === cor).length;
  const aoAbrir = useRef(meus);
  useEffect(() => {
    // Voltar um lance e jogar outro também passa a mesa.
    aoAbrir.current = Math.min(aoAbrir.current, meus);
    if (!seguinte || terminou || meus === aoAbrir.current) return;
    const passar = setTimeout(() => irPara(`partida/${seguinte}`, { trocar: true }), 700);
    return () => clearTimeout(passar);
  }, [seguinte, terminou, meus]);

  const desfazer = () => {
    setPromocao(null);
    setPendente(null);
    setVersao((v) => v + 1);
  };
  const enviar = (uci: string) => {
    setPromocao(null);
    if (preferencias.confirmar) return setPendente(uci);
    if (!controle.jogar(uci)) setVersao((v) => v + 1);
  };
  const aoJogar = (de: string, para: string) => {
    if (partida.ehPromocao(de, para)) setPromocao({ de, para });
    else enviar(de + para);
  };
  const digitar = (evento: FormEvent) => {
    evento.preventDefault();
    if (situacao !== 'sua-vez') return setErroDigitado('Espere a sua vez.');
    const uci = lerLance(partida.posicao, digitado);
    if (!uci) return setErroDigitado(`"${digitado}" não é um lance possível aqui.`);
    setDigitado('');
    setErroDigitado('');
    setVendoAntes(null);
    enviar(uci);
  };
  const ver = (n: number) => {
    desfazer();
    const alvo = Math.min(total, Math.max(0, n));
    setVendoAntes(alvo === total ? null : alvo);
  };
  const teclas = (evento: KeyboardEvent) => {
    const alvo = evento.target as HTMLElement;
    if (alvo.closest('input, [role=application], dialog')) return;
    if (evento.key === 'ArrowLeft') ver(vendo - 1);
    else if (evento.key === 'ArrowRight') ver(vendo + 1);
    else return;
    evento.preventDefault();
  };

  const novaContraOMesmo = async () => {
    const nova = novoRegistro({
      personagem: registro.personagem,
      rating: registro.rating,
      cor: outraCor(cor),
      ritmo: registro.ritmo,
      modo: registro.modo,
      ...(registro.inicial && { inicial: registro.inicial }),
    });
    await salvarPartida(nova);
    irPara(`partida/${nova.id}`);
  };
  const sair = async () => {
    if (grupo) return irPara(`jogar/simultanea/${grupo}`);
    if (controle.podeCancelar) await controle.cancelar();
    irPara('jogar');
  };
  const copiarPgn = async () => {
    const pgn = pgnDe(controle.registro);
    try {
      await navigator.clipboard.writeText(pgn);
      setAviso('PGN copiado.');
    } catch {
      baixar('partida.pgn', pgn, 'application/x-chess-pgn');
      setAviso('PGN baixado.');
    }
  };

  const personagem = personagemPorId(registro.personagem);
  const nome = personagem?.nome ?? 'Bot';
  const rosto = personagem && !registro.fora ? <Retrato de={personagem} /> : null;
  const estado: Record<typeof situacao, ReactNode> = {
    preparando: 'Preparando o adversário',
    'sua-vez': pendente
      ? `Confirmar ${escreverLance(mostrada.lances.at(-1)?.san ?? '', preferencias.figuras)}?`
      : partida.posicao.isCheck()
        ? 'Sua vez, você está em xeque'
        : 'Sua vez',
    pensando: `${nome} está pensando`,
    falha: navigator.onLine
      ? 'O adversário não carregou. O relógio está parado.'
      : 'Sem internet, e este adversário ainda não foi baixado. O relógio está parado.',
    fim: fim && textoDoFim(fim, cor),
  };
  const doRival = ultimoLance && ultimoLance.cor !== cor ? ultimoLance : null;

  const situacaoNaTela = (
    <div className="situacao" data-fim={!!fim}>
      <p className="titulo" role="status">
        {estado[situacao]}
      </p>
      <p className="suave">
        {recado === 'empate-recusado'
          ? `${nome} recusou o empate.`
          : !noFim
            ? `Vendo o lance ${partida.posicoes[Math.max(0, vendo - 1)]?.fullmoves}. O jogo está adiante.`
            : aviso ||
              (registro.simultanea
                ? `Mesa ${registro.simultanea.mesa} de ${mesas?.length ?? ''}`
                : '')}
      </p>
      <p className="oculto" aria-live="assertive">
        {doRival && `${nome}: ${lancePorExtenso(doRival.san)}`}
      </p>
    </div>
  );

  return (
    <div className="mesa" onKeyDown={teclas}>
      <h1 className="oculto">Partida contra {rival}</h1>
      <div className="tab-e-lados">
        <Lado
          nome={orientacao === cor ? rival : 'Você'}
          rosto={orientacao === cor && rosto}
          cor={outraCor(orientacao)}
          partida={partida}
          relogio={relogio}
        />
        <div className="area-do-tabuleiro">
          <Tabuleiro
            fen={pendente ? mostrada.fen : partida.fenEm(vendo)}
            orientacao={orientacao}
            vez={posicao?.turn ?? 'white'}
            xeque={posicao?.isCheck() ?? false}
            ultimo={pendente ?? partida.lances[vendo - 1]?.uci}
            minhaCor={!fim && noFim && !pendente && !promocao ? cor : undefined}
            destinos={destinos}
            aoJogar={aoJogar}
            anotando={anotando}
            coordenadas={preferencias.coordenadas}
            mostrarDestinos={preferencias.destinos}
            versao={versao}
            {...(marcas && { marcas })}
            selos={falaDoProfessor && !pendente ? selos : undefined}
          />
          {promocao && (
            <Promocao
              casa={promocao.para}
              cor={cor}
              orientacao={orientacao}
              aoEscolher={(letra) => enviar(promocao.de + promocao.para + letra)}
              aoCancelar={desfazer}
            />
          )}
        </div>
        <Lado
          nome={orientacao === cor ? 'Você' : rival}
          rosto={orientacao !== cor && rosto}
          cor={orientacao}
          partida={partida}
          relogio={relogio}
        />
      </div>

      <div className="painel" data-professor={comProfessor}>
        {!comProfessor && situacaoNaTela}
        {comProfessor && (
          <>
            <Fala
              falas={falas}
              dica={conselho?.dicas?.[quantasDicas - 1] ?? null}
              pensando={situacao === 'sua-vez'}
              falhou={falhou}
              calado={preferencias.calado}
            >
              {situacaoNaTela}
            </Fala>
            <CartaoDoPlano conselho={conselho} aoEscolher={() => planos.current?.showModal()} />
          </>
        )}

        <Lances
          lances={partida.lances}
          primeiro={partida.posicoes[0]?.fullmoves ?? 1}
          vendo={vendo}
          aoVer={ver}
          sinais={falaDoProfessor ? classes.map(emDestaque) : []}
        />

        {pendente ? (
          <div className="acoes">
            <button type="button" className="b" onClick={desfazer}>
              Desfazer
            </button>
            <button
              type="button"
              className="b forte"
              onClick={() => {
                controle.jogar(pendente);
                setPendente(null);
              }}
            >
              Confirmar
            </button>
          </div>
        ) : situacao === 'falha' ? (
          <div className="acoes">
            <button type="button" className="b" onClick={() => irPara('jogar')}>
              Sair
            </button>
            <button type="button" className="b forte" onClick={() => void controle.comecar()}>
              Tentar de novo
            </button>
          </div>
        ) : fim ? (
          <>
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
                disabled={noFim}
                onClick={() => ver(vendo + 1)}
              >
                ▶
              </button>
              <button type="button" className="b" onClick={() => void copiarPgn()}>
                Copiar PGN
              </button>
            </div>
            <div className="acoes">
              {seguinte ? (
                <a className="b" href={`#/partida/${seguinte}`}>
                  Próxima mesa
                </a>
              ) : (
                <button type="button" className="b" onClick={() => irPara('jogar')}>
                  Outro adversário
                </button>
              )}
              {grupo && (
                <a className="b" href={`#/jogar/simultanea/${grupo}`}>
                  Ver as mesas
                </a>
              )}
              {!registro.fora && !grupo && (
                <button type="button" className="b" onClick={() => void novaContraOMesmo()}>
                  Revanche
                </button>
              )}
            </div>
            {total >= 4 && (
              <a className="b forte" href={`#/revisao/${registro.id}`}>
                Revisar a partida
              </a>
            )}
          </>
        ) : (
          <div className="acoes">
            {registro.modo !== 'seria' && (
              <button
                type="button"
                className="b"
                disabled={!controle.podeVoltar}
                onClick={() => {
                  desfazer();
                  setVendoAntes(null);
                  controle.voltar();
                }}
              >
                {comProfessor ? 'Voltar' : 'Voltar lance'}
              </button>
            )}
            {comProfessor && (
              <button
                type="button"
                className="b"
                disabled={!conselho?.dicas || quantasDicas >= 4}
                onClick={pedirDica}
              >
                Dica
              </button>
            )}
            {comProfessor ? (
              <button
                type="button"
                className="b"
                disabled={!falas}
                onClick={() => explicacao.current?.showModal()}
              >
                Explicar
              </button>
            ) : (
              <button
                type="button"
                className="b"
                aria-pressed={anotando}
                onClick={() => setAnotando(!anotando)}
              >
                Marcar
              </button>
            )}
            <button type="button" className="b" onClick={() => menu.current?.showModal()}>
              Mais
            </button>
          </div>
        )}

        {!fim && (
          <form className="digitar" onSubmit={digitar}>
            <label htmlFor="lance">Digitar lance</label>
            <input
              id="lance"
              className="campo"
              value={digitado}
              placeholder="Cf3"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              aria-invalid={!!erroDigitado}
              aria-describedby="erro-do-lance"
              onChange={(e) => {
                setDigitado(e.target.value);
                setErroDigitado('');
              }}
            />
            <button type="submit" className="b" disabled={!digitado}>
              Jogar
            </button>
            <p id="erro-do-lance" className="erro" aria-live="polite">
              {erroDigitado}
            </p>
          </form>
        )}
      </div>

      {comProfessor && (
        <Explicacao caixa={explicacao} falas={falas} situacao={conselho?.situacao} />
      )}
      {comProfessor && (
        <EscolhaDoPlano
          caixa={planos}
          conselho={conselho}
          partida={partida}
          cor={cor}
          atual={planoId || null}
          aoEscolher={(plano) => seguirPlano(plano?.id ?? '')}
        />
      )}
      <dialog
        ref={menu}
        className="menu"
        aria-label="Mais opções"
        onClick={(e) => e.target === e.currentTarget && menu.current?.close()}
      >
        <form method="dialog">
          <button className="b" onClick={() => setGirado(!girado)}>
            Girar tabuleiro
          </button>
          {comProfessor && (
            <button className="b" aria-pressed={anotando} onClick={() => setAnotando(!anotando)}>
              {anotando ? 'Parar de marcar' : 'Marcar no tabuleiro'}
            </button>
          )}
          {comProfessor && (
            <button className="b" onClick={() => preferir({ calado: !preferencias.calado })}>
              {preferencias.calado ? 'Ouvir o professor' : 'Calar o professor'}
            </button>
          )}
          <button
            className="b"
            disabled={situacao !== 'sua-vez'}
            onClick={() => controle.oferecerEmpate()}
          >
            Oferecer empate
          </button>
          <button className="b" onClick={() => void sair()}>
            {grupo
              ? 'Ver todas as mesas'
              : controle.podeCancelar
                ? 'Cancelar partida'
                : 'Sair e continuar depois'}
          </button>
          {!controle.podeCancelar && <Desistir aoDesistir={() => controle.desistir()} />}
          <button className="ligacao">Fechar</button>
        </form>
      </dialog>
    </div>
  );
}

/** Pede um segundo toque antes de desistir. */
function Desistir({ aoDesistir }: { aoDesistir: () => void }) {
  const [perguntou, setPerguntou] = useState(false);
  // Chaves diferentes: sem elas o React reaproveita o botão no meio do clique, e o menu fecha.
  return perguntou ? (
    <button key="confirmar" className="b forte" onClick={aoDesistir}>
      Confirmar desistência
    </button>
  ) : (
    <button key="perguntar" type="button" className="b" onClick={() => setPerguntou(true)}>
      Desistir
    </button>
  );
}
