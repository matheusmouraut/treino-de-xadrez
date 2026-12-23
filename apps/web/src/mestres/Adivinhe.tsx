import type { ParaAdivinhar, PartidaParaAdivinhar } from '@xadrez/content';
import { chance, linhaEmPortugues, motivoDoLance, Partida } from '@xadrez/core';
import { PeaoProfessor } from '@xadrez/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useMemo, useState } from 'react';
import { banco, gravarEvento } from '../dados/banco.ts';
import { usePreferencias } from '../dados/preferencias.ts';
import { avaliar } from '../revisao/avaliar.ts';
import { irPara } from '../rotas.ts';
import { tocar } from '../sons.ts';
import { Mesa } from '../tabuleiro/Mesa.tsx';
import { Promocao } from '../tabuleiro/Promocao.tsx';
import { Tabuleiro } from '../tabuleiro/Tabuleiro.tsx';
import { contar } from '../textos.ts';
import { lancesPara, PARA_ADIVINHAR, useCarregado } from './dados.ts';

/** Meios-lances mostrados antes da primeira pergunta. Na abertura há muitos lances bons. */
const COMECO = 10;
const MAXIMO = 3;

export function PartidasParaAdivinhar() {
  const feitas = useLiveQuery(async () => {
    const eventos = await banco.eventos.where('tipo').equals('adivinhe-terminado').toArray();
    const melhor = new Map<string, number>();
    for (const e of eventos) {
      if (e.tipo !== 'adivinhe-terminado' || !e.de) continue;
      melhor.set(e.partida, Math.max(melhor.get(e.partida) ?? 0, (100 * e.pontos) / e.de));
    }
    return melhor;
  }, []);
  return (
    <div className="pagina">
      <header>
        <p>
          <a href="#/mestres">Mestres</a>
        </p>
        <h1>Adivinhe o lance</h1>
        <p>
          Jogue pelo lado indicado. Repetir o lance do mestre vale {MAXIMO} pontos, e outro lance
          bom também pontua, conforme o Stockfish.
        </p>
      </header>
      <ul className="lista curta">
        {PARA_ADIVINHAR.map((p) => {
          const nota = feitas?.get(p.id);
          return (
            <li key={p.id}>
              <a href={`#/mestres/adivinhe/${p.id}`}>
                <span>
                  <b>
                    {p.brancas} x {p.pretas}
                  </b>
                  <span className="suave">
                    {p.quando}. Você joga por {p.heroi}, de{' '}
                    {p.cor === 'white' ? 'brancas' : 'pretas'}.
                    {nota !== undefined && ` Sua melhor: ${Math.round(nota)}% dos pontos.`}
                  </span>
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function Adivinhe({ id }: { id: string }) {
  const [vez, setVez] = useState(0);
  const jogo = PARA_ADIVINHAR.find((p) => p.id === id);
  const lido = useCarregado(useCallback(() => lancesPara(id), [id]));
  if (jogo && lido === undefined) return <p className="pagina">Abrindo a partida</p>;
  if (!jogo || !lido) {
    return (
      <div className="pagina">
        <h1>Adivinhe o lance</h1>
        <p role="alert">
          {jogo ? 'Não consegui abrir a partida. Confira a internet.' : 'Esta partida não existe.'}
        </p>
        <a className="b" href="#/mestres/adivinhe">
          Ver as partidas
        </a>
      </div>
    );
  }
  return <Jogo key={vez} jogo={jogo} lido={lido} aoRepetir={() => setVez(vez + 1)} />;
}

type Resposta = { uci: string | null; perda: number; perdaDoMestre: number; pontos: number };

/** Pela chance de ganhar que o lance deixa escapar, nas mesmas faixas da revisão. */
const pontuar = (perda: number) => (perda <= 2 ? MAXIMO : perda <= 5 ? 2 : perda <= 10 ? 1 : 0);
const DIZER = ['Este lance custa caro.', 'Serve, mas havia melhor.', 'Bom lance.', 'Ótimo lance.'];

function Jogo(props: { jogo: PartidaParaAdivinhar; lido: ParaAdivinhar; aoRepetir: () => void }) {
  const { jogo, lido } = props;
  const { cor } = jogo;
  const { coordenadas, destinos: mostrarDestinos } = usePreferencias();
  const inteira = useMemo(
    () => lido.sans.reduce((p, san) => p.jogarSan(san), Partida.nova()),
    [lido],
  );
  const total = inteira.lances.length;
  const [em, setEm] = useState(() => {
    const vezDele = (COMECO % 2 === 0) === (cor === 'white');
    return Math.min(total, vezDele ? COMECO : COMECO + 1);
  });
  const [respostas, setRespostas] = useState<Resposta[]>([]);
  const [atual, setAtual] = useState<Resposta | null>(null);
  const [conferindo, setConferindo] = useState(false);
  const [erro, setErro] = useState('');
  const [acabou, setAcabou] = useState(false);
  const [promocao, setPromocao] = useState<{ de: string; para: string } | null>(null);
  const [versao, setVersao] = useState(0);

  const antes = useMemo(() => inteira.ate(em), [inteira, em]);
  const doMestre = inteira.lances[em]?.uci;
  const mostrada = atual && doMestre ? inteira.ate(em + 1) : antes;
  const destinos = useMemo(() => antes.destinos() as Map<string, string[]>, [antes]);
  const escrever = (uci: string) => linhaEmPortugues(antes.posicao, [uci])[0] ?? uci;

  const responder = async (uci: string | null) => {
    setPromocao(null);
    if (!doMestre) return;
    // O lance pode vir do tabuleiro com o roque escrito de outro jeito.
    const meu = uci && (antes.jogar(uci).lances.at(-1)?.uci ?? uci);
    setConferindo(true);
    setErro('');
    try {
      const [topo] = await avaliar(antes);
      const melhor = topo ? chance(topo.nota) : 50;
      const perdaDe = async (lance: string) => {
        if (topo?.lances[0] === lance) return 0;
        const depois = antes.jogar(lance);
        const fim = depois.fim();
        if (fim) return fim.motivo === 'mate' ? 0 : Math.max(0, melhor - 50);
        const [la] = await avaliar(depois);
        return la ? Math.max(0, melhor - (100 - chance(la.nota))) : 0;
      };
      const perdaDoMestre = await perdaDe(doMestre);
      const perda = !meu || meu === doMestre ? perdaDoMestre : await perdaDe(meu);
      // O lance do mestre vale tudo, a não ser que o motor o reprove.
      const igual = meu === doMestre && perda <= 10;
      const nova = {
        uci: meu,
        perda,
        perdaDoMestre,
        pontos: igual ? MAXIMO : meu ? pontuar(perda) : 0,
      };
      setAtual(nova);
      setRespostas((r) => [...r, nova]);
      tocar('lance');
    } catch {
      setVersao((v) => v + 1);
      setErro('O motor não respondeu. Confira a internet e jogue de novo.');
    } finally {
      setConferindo(false);
    }
  };

  const pontos = respostas.reduce((s, r) => s + r.pontos, 0);
  const de = respostas.length * MAXIMO;
  const iguais = respostas.filter(
    (r, i) => r.uci && r.uci === inteira.lances[inicio(cor) + 2 * i]?.uci,
  ).length;
  const terminar = () => {
    setAcabou(true);
    setAtual(null);
    tocar('fim');
    if (respostas.length) {
      void gravarEvento({
        tipo: 'adivinhe-terminado',
        partida: jogo.id,
        pontos,
        de,
        iguais,
        lances: respostas.length,
      });
    }
  };
  const seguir = () => {
    if (em + 2 >= total) {
      setEm(total);
      terminar();
      return;
    }
    setAtual(null);
    setEm(em + 2);
    tocar('lance');
  };

  const rival = inteira.lances[em - 1];
  const doRival = rival && linhaEmPortugues(inteira.ate(em - 1).posicao, [rival.uci])[0];
  const motivo = atual && doMestre ? motivoDoLance(antes, [doMestre]).texto : '';
  const nota = atual ? lido.notas[em] : lido.notas[em - 1];
  const daFonte = nota && (
    <p className="citacao">
      {jogo.fonte.startsWith('#') && <b>Capablanca escreveu: </b>}
      {nota}
    </p>
  );
  const nomeCurto = jogo.heroi.split(' ').at(-1);
  return (
    <Mesa
      solta
      titulo={`${jogo.brancas} x ${jogo.pretas}`}
      tabuleiro={
        <>
          <Tabuleiro
            fen={mostrada.fen}
            orientacao={cor}
            vez={mostrada.vez}
            xeque={mostrada.posicao.isCheck()}
            ultimo={mostrada.lances.at(-1)?.uci}
            minhaCor={!atual && !acabou && !conferindo && !promocao ? cor : undefined}
            destinos={destinos}
            aoJogar={(origem, para) =>
              antes.ehPromocao(origem, para)
                ? setPromocao({ de: origem, para })
                : void responder(origem + para)
            }
            coordenadas={coordenadas}
            mostrarDestinos={mostrarDestinos}
            versao={versao}
          />
          {promocao && (
            <Promocao
              casa={promocao.para}
              cor={cor}
              orientacao={cor}
              aoEscolher={(letra) => void responder(promocao.de + promocao.para + letra)}
              aoCancelar={() => {
                setPromocao(null);
                setVersao((v) => v + 1);
              }}
            />
          )}
        </>
      }
    >
      <p className="placar-do-jogo">
        <b>
          {pontos} de {de} pontos
        </b>
        <span className="suave">
          {contar(iguais, 'lance igual', 'lances iguais')} ao de {nomeCurto}
        </span>
      </p>
      <div className="fala alta" aria-live="polite">
        <PeaoProfessor
          humor={
            conferindo
              ? 'pensando'
              : erro || (atual && atual.pontos === 0)
                ? 'alerta'
                : atual || acabou
                  ? 'contente'
                  : 'normal'
          }
        />
        <div>
          {acabou ? (
            <>
              <p className="titulo">Fim da partida</p>
              <p>
                {respostas.length
                  ? `Em ${contar(respostas.length, 'lance', 'lances')}, você fez ${pontos} de ${de} pontos e jogou como ${nomeCurto} em ${iguais}.`
                  : 'Nenhum lance respondido.'}
              </p>
              {daFonte}
            </>
          ) : atual && doMestre ? (
            <>
              <p className="titulo">
                {!atual.uci
                  ? `${nomeCurto} jogou ${escrever(doMestre)}`
                  : atual.uci === doMestre
                    ? `Igual ao de ${nomeCurto}: ${escrever(doMestre)}`
                    : `${contar(atual.pontos, 'ponto', 'pontos')} por ${escrever(atual.uci)}`}
              </p>
              {atual.uci && atual.uci !== doMestre && (
                <p>
                  {DIZER[atual.pontos]} {nomeCurto} jogou <b>{escrever(doMestre)}</b>.
                </p>
              )}
              {atual.perdaDoMestre > 10 && (
                <p>O Stockfish discorda deste lance de {nomeCurto}: havia um bem melhor.</p>
              )}
              {motivo && <p>{motivo}</p>}
              {daFonte}
            </>
          ) : (
            <>
              <p className="titulo">
                {conferindo ? 'Conferindo o lance' : `O que ${nomeCurto} jogou?`}
              </p>
              <p>
                {erro ||
                  (doRival
                    ? `Lance ${antes.posicao.fullmoves}. O rival jogou ${doRival}.`
                    : 'Sua vez.')}
              </p>
              {daFonte}
            </>
          )}
        </div>
      </div>
      {acabou ? (
        <div className="acoes">
          <button type="button" className="b" onClick={props.aoRepetir}>
            Repetir
          </button>
          <button type="button" className="b forte" onClick={() => irPara('mestres/adivinhe')}>
            Outra partida
          </button>
        </div>
      ) : atual ? (
        <div className="acoes">
          <button type="button" className="b" onClick={terminar}>
            Parar aqui
          </button>
          <button type="button" className="b forte" onClick={seguir}>
            Seguir
          </button>
        </div>
      ) : (
        <div className="acoes">
          <button type="button" className="b" onClick={terminar} disabled={conferindo}>
            Parar aqui
          </button>
          <button
            type="button"
            className="b"
            disabled={conferindo}
            onClick={() => void responder(null)}
          >
            Não sei, mostrar
          </button>
        </div>
      )}
      <p>
        <a href={jogo.fonte}>
          {jogo.fonte.startsWith('#') ? 'Ler a partida no livro' : 'Fonte dos lances'}
        </a>
      </p>
    </Mesa>
  );
}

const inicio = (cor: 'white' | 'black') => (cor === 'white' ? COMECO : COMECO + 1);
