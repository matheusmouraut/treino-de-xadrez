import { type LivroDeNomes, reconhecerAbertura } from '@xadrez/content';
import {
  analisarPartida,
  type Avaliacao,
  type Cor,
  type Instrucao,
  instruir,
  Partida,
} from '@xadrez/core';
import { PeaoProfessor } from '@xadrez/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { usePreferencias } from '../dados/preferencias.ts';
import { Lances } from '../jogo/Lances.tsx';
import { avaliar } from '../revisao/avaliar.ts';
import { emDestaque } from '../revisao/classes.ts';
import { notaDaAbertura } from '../revisao/notas.ts';
import { abrirLivro } from '../revisao/provar.ts';
import { NomeDaClasse, Selo } from '../revisao/Selo.tsx';
import { irPara } from '../rotas.ts';
import { tocar } from '../sons.ts';
import { Mesa } from '../tabuleiro/Mesa.tsx';
import { Tabuleiro } from '../tabuleiro/Tabuleiro.tsx';
import { aparar, guardarLinha } from '../treino/repertorio.ts';

const TETO_MS = 400;
const SEM_SETAS: string[] = [];

/** Avalia cada posição da linha uma vez. Devolve nulo enquanto falta alguma. */
function useConferencia(partida: Partida, naTeoria: number) {
  const memoria = useRef(new Map<string, Avaliacao>());
  const [pronta, setPronta] = useState<{ de: Partida; avaliacoes: Avaliacao[] } | null>(null);
  const [falhou, setFalhou] = useState(false);
  useEffect(() => {
    let vale = true;
    const conferir = async () => {
      const avaliacoes: Avaliacao[] = [];
      for (let i = 0; i <= partida.ucis.length; i++) {
        const chave = partida.ucis.slice(0, i).join(' ');
        const guardada = memoria.current.get(chave) ?? (await avaliar(partida.ate(i), TETO_MS));
        memoria.current.set(chave, guardada);
        if (!vale) return;
        avaliacoes.push(guardada);
      }
      setPronta({ de: partida, avaliacoes });
      setFalhou(false);
    };
    conferir().catch(() => vale && setFalhou(true));
    return () => {
      vale = false;
    };
  }, [partida]);
  const avaliacoes = pronta?.de === partida ? pronta.avaliacoes : null;
  const lances = useMemo(
    () => (avaliacoes ? analisarPartida(partida, avaliacoes, naTeoria) : null),
    [partida, avaliacoes, naTeoria],
  );
  return { avaliacoes, lances, falhou };
}

function comecar(lances: string[]): Partida {
  try {
    return Partida.deLances(lances);
  } catch {
    return Partida.nova();
  }
}

/** A pessoa joga pelos dois lados. O motor confere cada lance, e o professor diz o que ele faz. */
export function MontarLinha({ cor, comeco }: { cor: Cor; comeco: string[] }) {
  const { coordenadas, destinos: mostrarDestinos } = usePreferencias();
  const [partida, setPartida] = useState(() => comecar(comeco));
  const [vendo, setVendo] = useState(partida.ucis.length);
  const [sugerir, setSugerir] = useState(false);
  const [nome, setNome] = useState<string | null>(null);
  const [anotacao, setAnotacao] = useState('');
  const [livro, setLivro] = useState<LivroDeNomes | null>(null);
  useEffect(() => {
    let vale = true;
    abrirLivro().then(
      (l) => vale && setLivro(l),
      () => undefined,
    );
    return () => {
      vale = false;
    };
  }, []);

  const abertura = useMemo(
    () => (livro ? reconhecerAbertura(partida, livro) : null),
    [livro, partida],
  );
  const { avaliacoes, lances, falhou } = useConferencia(partida, abertura?.naTeoria ?? 0);
  const mostrada = useMemo(() => partida.ate(vendo), [partida, vendo]);
  const destinos = useMemo(() => mostrada.destinos() as Map<string, string[]>, [mostrada]);
  const feito = lances?.[vendo - 1];
  const instrucao = useMemo((): Instrucao | null => {
    if (!feito || !avaliacoes) return null;
    return instruir({
      antes: partida.ate(vendo - 1),
      lance: feito,
      melhor: avaliacoes[vendo - 1]?.[0]?.lances ?? [],
      resposta: avaliacoes[vendo]?.[0]?.lances ?? [],
      nota: notaDaAbertura(partida, vendo - 1),
    });
  }, [partida, vendo, feito, avaliacoes]);

  const ir = (n: number) => {
    setSugerir(false);
    setVendo(Math.min(partida.ucis.length, Math.max(0, n)));
  };
  const jogar = (de: string, para: string) => {
    const uci = de + para + (mostrada.ehPromocao(de, para) ? 'q' : '');
    const nova = mostrada.jogar(uci);
    tocar(nova.lances.at(-1)?.captura ? 'captura' : 'lance');
    // O mesmo lance de antes só avança: o resto da linha fica.
    if (nova.ucis[vendo] === partida.ucis[vendo]) return ir(vendo + 1);
    setSugerir(false);
    setPartida(nova);
    setVendo(nova.ucis.length);
  };
  const apagar = () => {
    setSugerir(false);
    setPartida(partida.ate(Math.max(0, vendo - 1)));
    setVendo(Math.max(0, vendo - 1));
  };

  const prontos = aparar(cor, partida.ucis);
  const sugestoes = avaliacoes?.[vendo]?.flatMap((l) => l.lances.slice(0, 1)) ?? [];
  const nomeFinal = (nome ?? abertura?.nome ?? '').trim() || 'Minha linha';
  const ruins = lances?.filter((l) => l.cor === cor && l.perda > 10).length ?? 0;
  const guardar = async () => {
    await guardarLinha({ cor, nome: nomeFinal, lances: partida.ucis, anotacao: anotacao.trim() });
    irPara('estudar/repertorio');
  };

  return (
    <Mesa
      solta
      titulo="Montar uma linha"
      tabuleiro={
        <Tabuleiro
          fen={mostrada.fen}
          orientacao={cor}
          vez={mostrada.vez}
          xeque={mostrada.posicao.isCheck()}
          ultimo={mostrada.ucis.at(-1)}
          minhaCor={mostrada.vez}
          destinos={destinos}
          aoJogar={jogar}
          coordenadas={coordenadas}
          mostrarDestinos={mostrarDestinos}
          setas={sugerir ? sugestoes : SEM_SETAS}
          selos={feito && [{ casa: feito.uci.slice(2, 4), classe: feito.classe }]}
        />
      }
    >
      <div className="topo-da-aula">
        <p className="titulo">Montar uma linha</p>
        <a className="ligacao" href="#/estudar/repertorio">
          Repertório
        </a>
      </div>
      <div className="fala media" aria-live="polite">
        <PeaoProfessor humor={feito && feito.perda > 10 ? 'alerta' : 'normal'} />
        <div>
          {!vendo ? (
            <p>
              Jogue pelos dois lados: os seus lances e as respostas que você espera. O motor confere
              cada um.
            </p>
          ) : instrucao ? (
            <>
              <p>
                <Selo classe={instrucao.classe} />
                <NomeDaClasse classe={instrucao.classe} san={instrucao.san} />. {instrucao.porque}
              </p>
              {instrucao.melhor && instrucao.melhor.porque && (feito?.perda ?? 0) > 5 && (
                <p className="suave">
                  O motor prefere {instrucao.melhor.san}. {instrucao.melhor.porque}
                </p>
              )}
            </>
          ) : (
            <p>
              {falhou ? 'Não consegui conferir. A linha pode ser guardada assim.' : 'Conferindo'}
            </p>
          )}
        </div>
      </div>
      <Lances
        lances={partida.lances}
        vendo={vendo}
        aoVer={ir}
        sinais={lances?.map((l) => emDestaque(l.classe)) ?? []}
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
        <button type="button" className="b" disabled={!vendo} onClick={apagar}>
          Apagar
        </button>
        <button
          type="button"
          className="b"
          aria-pressed={sugerir}
          disabled={!sugestoes.length}
          onClick={() => setSugerir(!sugerir)}
        >
          Sugerir
        </button>
      </div>
      <form
        className="guardar-linha"
        onSubmit={(e) => {
          e.preventDefault();
          void guardar();
        }}
      >
        <label htmlFor="nome-da-linha">Nome</label>
        <input
          id="nome-da-linha"
          className="campo"
          maxLength={60}
          value={nome ?? abertura?.nome ?? ''}
          placeholder="Minha linha"
          onChange={(e) => setNome(e.target.value)}
        />
        <label htmlFor="nota-da-linha">O que lembrar no fim</label>
        <input
          id="nota-da-linha"
          className="campo"
          maxLength={200}
          value={anotacao}
          placeholder="Meu plano depois da abertura"
          onChange={(e) => setAnotacao(e.target.value)}
        />
        <p className="suave">
          {!prontos
            ? 'Para guardar, a linha precisa de pelo menos dois lances seus.'
            : ruins
              ? `${ruins === 1 ? 'Um lance seu perde' : `${ruins} lances seus perdem`} mais de 10 pontos de chance. Dá para guardar mesmo assim.`
              : prontos.length < partida.ucis.length
                ? 'O último lance do rival não entra: a linha termina no seu lance.'
                : ''}
        </p>
        <button type="submit" className="b forte" disabled={!prontos}>
          Guardar no repertório
        </button>
      </form>
    </Mesa>
  );
}
