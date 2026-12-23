import { type FinalDeEstudo, FINAIS } from '@xadrez/content';
import { chance, type Cor, type Exercicio, linhaEmPortugues, Partida } from '@xadrez/core';
import { PeaoProfessor } from '@xadrez/ui';
import { useMemo, useState } from 'react';
import { usePreferencias } from '../dados/preferencias.ts';
import { avaliar } from '../revisao/avaliar.ts';
import { irPara } from '../rotas.ts';
import { tocar } from '../sons.ts';
import { Mesa } from '../tabuleiro/Mesa.tsx';
import { Promocao } from '../tabuleiro/Promocao.tsx';
import { Tabuleiro } from '../tabuleiro/Tabuleiro.tsx';
import { concluir } from '../treino/dados.ts';
import { resultadoExato } from '../treino/tabela.ts';

/** Lances seus sem escorregar para o empate contar como segurado. */
const RESISTIR = 15;

export function Final({ id }: { id: string }) {
  const final = FINAIS.find((f) => f.id === id);
  const [vez, setVez] = useState(0);
  if (!final) {
    return (
      <div className="pagina">
        <h1>Final não encontrado</h1>
        <a className="b" href="#/estudar">
          Voltar para Estudar
        </a>
      </div>
    );
  }
  return <Praticar key={vez} final={final} aoRepetir={() => setVez(vez + 1)} />;
}

const contar = (p: Partida, cor: Cor, pecas: ('queen' | 'rook')[]) =>
  pecas.reduce((n, x) => n + p.posicao.board.pieces(cor, x).size(), 0);

type Fase = 'jogando' | 'pensando' | 'escapou' | 'feito';

function Praticar({ final, aoRepetir }: { final: FinalDeEstudo; aoRepetir: () => void }) {
  const { cor, meta } = final;
  const rival: Cor = cor === 'white' ? 'black' : 'white';
  const { coordenadas, destinos: mostrarDestinos } = usePreferencias();
  const [partida, setPartida] = useState(() => Partida.nova(final.fen));
  const [fase, setFase] = useState<Fase>('jogando');
  const [recado, setRecado] = useState('');
  const [escorregou, setEscorregou] = useState(0);
  const [dicas, setDicas] = useState(0);
  const [comecou] = useState(() => Date.now());
  const [promocao, setPromocao] = useState<{ de: string; para: string } | null>(null);
  const [versao, setVersao] = useState(0);
  const destinos = useMemo(() => partida.destinos() as Map<string, string[]>, [partida]);

  const fechar = (texto: string) => {
    setFase('feito');
    setRecado(texto);
    tocar('fim');
    const exercicio: Exercicio = {
      id: `final-${final.id}`,
      fen: final.fen,
      lances: [],
      cor,
      temas: [final.grupo === 'Rei e peão' ? 'final-de-peoes' : 'final-com-pecas'],
      rating: null,
    };
    const resultado = { acertou: escorregou === 0, dicas, ms: Date.now() - comecou };
    void concluir(exercicio, resultado, 'final');
  };
  const escapar = (texto: string) => {
    setFase('escapou');
    setRecado(texto);
    setEscorregou((n) => n + 1);
  };

  const jogar = async (uci: string) => {
    setPromocao(null);
    const depois = partida.jogar(uci);
    const san = linhaEmPortugues(partida.posicao, [uci])[0];
    setPartida(depois);
    setDicas(0);
    tocar(depois.posicao.isCheck() ? 'xeque' : 'lance');
    const fim = depois.fim();
    if (fim) {
      if (fim.motivo === 'mate') return fechar('Xeque-mate.');
      if (meta === 'empatar') return fechar(`Empate por ${fim.motivo}.`);
      return escapar(`Com ${san}, a partida empatou por ${fim.motivo}.`);
    }
    setFase('pensando');
    try {
      const [[resposta], exato] = await Promise.all([
        avaliar(depois, 500),
        resultadoExato(depois.fen),
      ]);
      if (!resposta?.lances[0]) throw new Error('Sem resposta');
      const minha = 100 - chance(resposta.nota);
      // A vez é do adversário: perdido para ele é ganho para a pessoa.
      const venco = exato ? exato === 'perdido' : minha >= 65;
      const perco = exato ? exato === 'ganho' : minha < 30;
      if (meta === 'vencer' && !venco) return escapar(`${san} deixou a vitória escapar.`);
      if (meta === 'empatar' && perco) return escapar(`${san} perde. O empate escapou.`);
      const seguinte = depois.jogar(resposta.lances[0]);
      setPartida(seguinte);
      tocar(seguinte.posicao.isCheck() ? 'xeque' : 'lance');
      const acabou = seguinte.fim();
      if (acabou) {
        if (acabou.motivo === 'mate') return escapar('Você levou mate.');
        if (meta === 'empatar') return fechar(`Empate por ${acabou.motivo}.`);
        return escapar(`Empatou por ${acabou.motivo}.`);
      }
      const { board } = seguinte.posicao;
      const inicio = Partida.nova(final.fen);
      const promoveu = contar(seguinte, cor, ['queen']) > contar(inicio, cor, ['queen']);
      const limpo = board[rival].size() === 1 && contar(seguinte, cor, ['queen', 'rook']) > 0;
      if (
        meta === 'vencer' &&
        final.grupo !== 'Mates básicos' &&
        minha >= 95 &&
        (promoveu || limpo)
      ) {
        return fechar('Daqui em diante é só dar mate. O final está ganho.');
      }
      if (meta === 'empatar' && seguinte.lances.length >= RESISTIR * 2) {
        return fechar(`${RESISTIR} lances sem escorregar. O empate está seguro.`);
      }
      setFase('jogando');
      setRecado('');
    } catch {
      setPartida(partida);
      setVersao((v) => v + 1);
      setFase('jogando');
      setRecado('O motor não respondeu. Confira a internet e jogue de novo.');
    }
  };
  const voltar = () => {
    // Volta para antes do seu último lance, com ou sem resposta do adversário.
    setPartida(partida.voltar(partida.vez === cor ? 2 : 1));
    setFase('jogando');
    setRecado('');
  };

  const meus = Math.ceil(partida.lances.length / 2);
  return (
    <Mesa
      solta
      titulo={final.nome}
      tabuleiro={
        <>
          <Tabuleiro
            fen={partida.fen}
            orientacao={cor}
            vez={partida.vez}
            xeque={partida.posicao.isCheck()}
            ultimo={partida.lances.at(-1)?.uci}
            minhaCor={fase === 'jogando' && !promocao ? cor : undefined}
            destinos={destinos}
            aoJogar={(de, para) =>
              partida.ehPromocao(de, para) ? setPromocao({ de, para }) : void jogar(de + para)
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
      <div className="fala alta" aria-live="polite">
        <PeaoProfessor
          humor={
            fase === 'feito'
              ? 'contente'
              : fase === 'escapou'
                ? 'alerta'
                : fase === 'pensando'
                  ? 'pensando'
                  : 'normal'
          }
        />
        <div>
          <p className="titulo">{final.nome}</p>
          <p>
            {recado ||
              (meus === 0
                ? meta === 'vencer'
                  ? 'Ganhe esta posição contra o Stockfish.'
                  : 'Você está pior. Segure o empate contra o Stockfish.'
                : fase === 'pensando'
                  ? 'Vez do Stockfish.'
                  : `Seu lance ${meus + 1}.`)}
          </p>
          <ol className="dicas">
            {final.ideia.slice(0, meus === 0 ? final.ideia.length : dicas).map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ol>
        </div>
      </div>
      {fase === 'feito' ? (
        <div className="acoes">
          <button type="button" className="b" onClick={aoRepetir}>
            Repetir
          </button>
          <button type="button" className="b forte" onClick={() => irPara('estudar/finais')}>
            Voltar para Estudar
          </button>
        </div>
      ) : (
        <div className="acoes">
          <button type="button" className="b" onClick={() => irPara('estudar/finais')}>
            Sair
          </button>
          {fase === 'escapou' ? (
            <button type="button" className="b forte" onClick={voltar}>
              Voltar o lance
            </button>
          ) : (
            <>
              <a className="b" href={`#/licao/final/${final.id}`}>
                Ver exemplo
              </a>
              {meus > 0 && (
                <button
                  type="button"
                  className="b"
                  disabled={dicas >= final.ideia.length}
                  onClick={() => setDicas(dicas + 1)}
                >
                  Lembrar a ideia
                </button>
              )}
            </>
          )}
        </div>
      )}
    </Mesa>
  );
}
