import {
  chance,
  dicas as dicasDe,
  type Exercicio,
  linhaEmPortugues,
  narrar,
  Partida,
  serve,
} from '@xadrez/core';
import { PeaoProfessor } from '@xadrez/ui';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { usePreferencias } from '../dados/preferencias.ts';
import { Passeio } from '../licao/Passeio.tsx';
import { avaliar } from '../revisao/avaliar.ts';
import { tocar } from '../sons.ts';
import { Mesa } from '../tabuleiro/Mesa.tsx';
import { Promocao } from '../tabuleiro/Promocao.tsx';
import { Tabuleiro } from '../tabuleiro/Tabuleiro.tsx';
import type { Resultado } from './dados.ts';

const TOLERANCIA = 5;
const ESPERA = 450;
/** Na primeira passada, tempo para ler o motivo do lance do adversário. */
const ESPERA_GUIADA = 1600;
const SEM_MARCAS: readonly string[] = [];

/**
 * Resolve uma sequência no tabuleiro. A pessoa joga um lado e o app responde pelo outro. Com
 * `guiado`, a seta mostra o lance: é a primeira passada de uma linha de abertura.
 */
export function Resolver(props: {
  exercicio: Exercicio;
  titulo: string;
  pergunta: string;
  guiado?: boolean;
  /** Corrida: sem dica, e o primeiro erro encerra. Quem chamou passa para o próximo. */
  rapido?: boolean;
  /** Motivo de cada lance da sequência, para quem está aprendendo a linha. */
  notas?: readonly (string | undefined)[];
  cabecalho?: ReactNode;
  seguir: string;
  aoTerminar: (resultado: Resultado) => void;
  aoSeguir: () => void;
  aoSair: () => void;
}) {
  const { exercicio, guiado = false, rapido = false } = props;
  const { cor, lances, fen } = exercicio;
  const { coordenadas, destinos: mostrarDestinos } = usePreferencias();
  const completa = useMemo(() => Partida.deLances(lances, fen), [lances, fen]);

  const [feitos, setFeitos] = useState(0);
  /** Final diferente do previsto: outro mate ou outro lance bom. */
  const [outroFim, setOutroFim] = useState<Partida | null>(null);
  const [erros, setErros] = useState(0);
  const [mostrou, setMostrou] = useState(false);
  const [dicas, setDicas] = useState({ em: -1, quantas: 0, total: 0 });
  const [recado, setRecado] = useState('');
  const [conferindo, setConferindo] = useState(false);
  const [promocao, setPromocao] = useState<{ de: string; para: string } | null>(null);
  const [versao, setVersao] = useState(0);
  const comecou = useRef(0);
  const avisou = useRef(false);

  const partida = useMemo(() => outroFim ?? completa.ate(feitos), [outroFim, completa, feitos]);
  const perdeu = rapido && erros > 0;
  const terminou = perdeu || !!outroFim || feitos === lances.length;
  const minhaVez = !terminou && partida.vez === cor;
  const esperado = lances[feitos];
  const acertou = erros === 0 && !mostrou;

  useEffect(() => {
    if (terminou || minhaVez) {
      comecou.current ||= Date.now();
      return;
    }
    const resposta = setTimeout(
      () => {
        setFeitos((n) => n + 1);
        tocar('lance');
      },
      guiado && feitos ? ESPERA_GUIADA : ESPERA,
    );
    return () => clearTimeout(resposta);
  }, [terminou, minhaVez, feitos, guiado]);

  const { aoTerminar } = props;
  useEffect(() => {
    if (!terminou || avisou.current) return;
    avisou.current = true;
    aoTerminar({ acertou, dicas: dicas.total, ms: Date.now() - comecou.current });
  }, [terminou, acertou, dicas.total, aoTerminar]);

  const passos = useMemo(
    () => (minhaVez ? dicasDe(partida.posicao, lances.slice(feitos)) : null),
    [minhaVez, partida, lances, feitos],
  );
  const quantas = dicas.em === feitos ? dicas.quantas : 0;
  const destinos = useMemo(() => partida.destinos() as Map<string, string[]>, [partida]);

  const errar = (san: string) => {
    setErros((n) => n + 1);
    setRecado(guiado ? 'Jogue o lance da seta.' : `${san} não é o lance. Tente outro.`);
    setVersao((v) => v + 1);
  };
  const jogar = async (uci: string) => {
    setPromocao(null);
    if (!esperado) return;
    const depois = partida.jogar(uci);
    if (serve(partida, uci, esperado)) {
      setRecado('');
      tocar(depois.posicao.isCheck() ? 'xeque' : 'lance');
      const igual = depois.lances.at(-1)?.uci === partida.jogar(esperado).lances.at(-1)?.uci;
      if (igual) setFeitos(feitos + 1);
      else setOutroFim(depois);
      return;
    }
    const san = linhaEmPortugues(partida.posicao, [uci])[0] ?? uci;
    if (!exercicio.aceitaOutro) return errar(san);
    setConferindo(true);
    try {
      const [aqui, la] = [await avaliar(partida), await avaliar(depois)];
      const topo = aqui[0] ? chance(aqui[0].nota) : 50;
      const chegou = la[0] ? 100 - chance(la[0].nota) : 50;
      if (topo - chegou <= TOLERANCIA) setOutroFim(depois);
      else errar(san);
    } catch {
      errar(san);
    } finally {
      setConferindo(false);
    }
  };

  const resposta = linhaEmPortugues(completa.posicoes[0] as never, lances)[0] ?? '';
  const { notas } = props;
  // Depois de resolver, a mesma sequência vira explicação, lance a lance.
  const quadros = useMemo(
    () =>
      terminou && !rapido
        ? narrar({ ...exercicio, abertura: 'A posição no começo.', ...(notas && { notas }) })
        : null,
    [terminou, rapido, exercicio, notas],
  );
  const [parada, setParada] = useState<number | null>(null);
  const onde = parada ?? (quadros ? quadros.length - 1 : 0);
  // Quem achou outro lance bom vê o próprio lance até começar a passear.
  const quadro = parada === null && outroFim ? null : quadros?.[onde];
  return (
    <Mesa
      solta
      titulo={props.titulo}
      tabuleiro={
        <>
          <Tabuleiro
            fen={quadro?.fen ?? partida.fen}
            orientacao={cor}
            vez={quadro?.vez ?? partida.vez}
            xeque={quadro?.xeque ?? partida.posicao.isCheck()}
            ultimo={quadro ? quadro.uci : partida.lances.at(-1)?.uci}
            marcas={quadro?.marcas ?? SEM_MARCAS}
            minhaCor={minhaVez && !conferindo && !promocao ? cor : undefined}
            destinos={destinos}
            aoJogar={(de, para) =>
              partida.ehPromocao(de, para) ? setPromocao({ de, para }) : void jogar(de + para)
            }
            coordenadas={coordenadas}
            mostrarDestinos={mostrarDestinos}
            versao={versao}
            {...(guiado && minhaVez && esperado && { setas: [esperado] })}
          />
          {promocao && (
            <Promocao
              casa={promocao.para}
              cor={cor}
              orientacao={cor}
              aoEscolher={(letra) => void jogar(promocao.de + promocao.para + letra)}
              aoCancelar={() => {
                setPromocao(null);
                setVersao((v) => v + 1);
              }}
            />
          )}
        </>
      }
    >
      {props.cabecalho}
      <div className="fala alta" aria-live="polite">
        <PeaoProfessor
          humor={terminou ? (acertou ? 'contente' : 'normal') : recado ? 'alerta' : 'pensando'}
        />
        <div>
          {terminou ? (
            <>
              <p className="titulo">
                {guiado ? 'Agora sem a seta' : acertou ? 'Certo' : 'Este volta na revisão'}
              </p>
              {quadro && !(exercicio.explicacao && parada === null) && (
                <p>
                  {quadro.san && <b>{quadro.san}</b>} {quadro.texto}
                </p>
              )}
              {exercicio.explicacao && parada === null && <p>{exercicio.explicacao}</p>}
              {exercicio.aceitaOutro && parada === null && (
                <p className="suave">O motor prefere {resposta}.</p>
              )}
            </>
          ) : (
            <>
              <p className="titulo">{props.pergunta}</p>
              <p>{conferindo ? 'Conferindo' : recado}</p>
              {guiado && !recado && <p>{notas?.[minhaVez ? feitos : feitos - 1]}</p>}
              <ol className="dicas">
                {passos?.slice(0, quantas).map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ol>
            </>
          )}
        </div>
      </div>
      {quadros && !guiado && <Passeio setas quadros={quadros} onde={onde} aoIr={setParada} />}
      {terminou && !rapido ? (
        <button type="button" className="b forte" onClick={props.aoSeguir}>
          {props.seguir}
        </button>
      ) : (
        <div className="acoes">
          <button type="button" className="b" onClick={props.aoSair}>
            Sair
          </button>
          {!guiado && !rapido && (
            <button
              type="button"
              className="b"
              disabled={!minhaVez || conferindo}
              onClick={() => {
                if (quantas < 3) {
                  setDicas({ em: feitos, quantas: quantas + 1, total: dicas.total + 1 });
                } else {
                  setMostrou(true);
                  setRecado('');
                  setFeitos(feitos + 1);
                }
              }}
            >
              {quantas < 3 ? `Dica ${quantas + 1} de 3` : 'Mostrar o lance'}
            </button>
          )}
        </div>
      )}
    </Mesa>
  );
}
