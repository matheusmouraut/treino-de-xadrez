import { aberturasDeEstudo, type LancesDosJogadores } from '@xadrez/content';
import {
  type Arvore,
  chaveDoExplorador,
  type Cor,
  linhaEmPortugues,
  montarArvore,
  numerada,
  Partida,
} from '@xadrez/core';
import { PeaoProfessor } from '@xadrez/ui';
import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import { banco } from '../dados/banco.ts';
import { usePreferencias } from '../dados/preferencias.ts';
import { jogarDaqui } from '../jogo/daqui.ts';
import { abrirJogadores } from '../revisao/provar.ts';
import { tocar } from '../sons.ts';
import { Mesa } from '../tabuleiro/Mesa.tsx';
import { Tabuleiro } from '../tabuleiro/Tabuleiro.tsx';
import { FaixaDosJogadores } from '../treino/FaixaDosJogadores.tsx';
import { lanceDoRival, type LanceDoRival, respostasDo } from '../treino/praticar.ts';
import { comoAbertura } from '../treino/repertorio.ts';

/** O repertório da pessoa contra o que os jogadores respondem de verdade. */
export function PraticarRepertorio({ cor }: { cor: Cor }) {
  const [pronto, setPronto] = useState<{ arvore: Arvore; base: LancesDosJogadores } | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [vez, setVez] = useState(0);
  useEffect(() => {
    let vale = true;
    const abrir = async () => {
      const [gravadas, linhas, base] = await Promise.all([
        banco.repertorio.toCollection().primaryKeys(),
        banco.linhas.toArray(),
        abrirJogadores(),
      ]);
      const ids = new Set<string>(gravadas);
      const escolhidas = aberturasDeEstudo().filter((a) => a.cor === cor && ids.has(a.id));
      return { arvore: montarArvore(cor, [...escolhidas, comoAbertura(cor, linhas)]), base };
    };
    abrir().then(
      (p) => vale && setPronto(p),
      () => vale && setFalhou(true),
    );
    return () => {
      vale = false;
    };
  }, [cor]);
  if (falhou) return <p className="pagina">Não consegui abrir. Confira a internet.</p>;
  if (!pronto) return <p className="pagina">Abrindo</p>;
  if (!pronto.arvore.nos.size) {
    return (
      <div className="pagina">
        <h1>Praticar repertório</h1>
        <p>Você ainda não escolheu aberturas {cor === 'white' ? 'de brancas' : 'de pretas'}.</p>
        <a className="b forte" href="#/estudar/repertorio">
          Escolher
        </a>
      </div>
    );
  }
  return <Rodada key={vez} cor={cor} {...pronto} aoRepetir={() => setVez(vez + 1)} />;
}

function Rodada(props: {
  cor: Cor;
  arvore: Arvore;
  base: LancesDosJogadores;
  aoRepetir: () => void;
}) {
  const { cor, arvore, base, aoRepetir } = props;
  const { coordenadas, destinos: mostrarDestinos, faixaDoExplorador: faixa } = usePreferencias();
  const [partida, setPartida] = useState(() => Partida.nova());
  const [rival, setRival] = useState<LanceDoRival | null>(null);
  const [errado, setErrado] = useState<string | null>(null);
  const [mostrou, setMostrou] = useState(false);
  const [certos, setCertos] = useState(0);
  const [erros, setErros] = useState(0);
  const [versao, setVersao] = useState(0);
  const [acabou, setAcabou] = useState(false);

  const minhaVez = partida.vez === cor;
  const esperados = useMemo(
    () => (minhaVez ? respostasDo(arvore, partida.fen) : []),
    [arvore, partida, minhaVez],
  );
  const semResposta = minhaVez && !esperados.length;
  const fim = acabou || semResposta;
  const destinos = useMemo(() => partida.destinos() as Map<string, string[]>, [partida]);

  const responder = useEffectEvent(() => {
    // Sem nada adiante nas linhas, o repertório foi até o fim.
    const lance = lanceDoRival({ arvore, partida, base, faixa, acaso: Math.random });
    if (!lance) return setAcabou(true);
    setRival(lance);
    const nova = partida.jogar(lance.uci);
    setPartida(nova);
    tocar(nova.lances.at(-1)?.captura ? 'captura' : 'lance');
  });
  useEffect(() => {
    if (minhaVez || acabou) return;
    const espera = setTimeout(() => responder(), 500);
    return () => clearTimeout(espera);
  }, [partida, minhaVez, acabou]);

  const emPortugues = (de: Partida, uci: string) => linhaEmPortugues(de.posicao, [uci])[0] ?? uci;
  const jogar = (uci: string) => {
    if (!esperados.includes(uci)) {
      setErrado(emPortugues(partida, uci));
      if (!errado) setErros(erros + 1);
      setVersao(versao + 1);
      return;
    }
    // Lance visto na resposta não conta como lembrado.
    if (!errado && !mostrou) setCertos(certos + 1);
    setErrado(null);
    setMostrou(false);
    const nova = partida.jogar(uci);
    setPartida(nova);
    tocar(nova.lances.at(-1)?.captura ? 'captura' : 'lance');
  };

  const ultimo = partida.ucis.length;
  const doRival =
    rival && minhaVez && ultimo ? emPortugues(partida.ate(ultimo - 1), rival.uci) : null;
  // A última resposta do rival já estava nas linhas? Então a linha só terminou.
  const saiu = semResposta && ultimo > 0 && !arvore.nos.has(chaveDoExplorador(partida.fen));
  const quantos = rival?.parte != null ? `${Math.max(1, Math.round(rival.parte * 100))}%` : null;

  return (
    <Mesa
      solta
      titulo="Praticar repertório"
      tabuleiro={
        <Tabuleiro
          fen={partida.fen}
          orientacao={cor}
          vez={partida.vez}
          xeque={partida.posicao.isCheck()}
          ultimo={partida.ucis.at(-1)}
          minhaCor={fim ? undefined : cor}
          destinos={minhaVez ? destinos : new Map()}
          aoJogar={(de, para) => jogar(partida.ehPromocao(de, para) ? `${de}${para}q` : de + para)}
          coordenadas={coordenadas}
          mostrarDestinos={mostrarDestinos}
          setas={mostrou ? esperados : []}
          versao={versao}
        />
      }
    >
      <div className="topo-da-aula">
        <p className="titulo">Praticar repertório</p>
        <a className="ligacao" href="#/estudar/repertorio">
          Sair
        </a>
      </div>
      <div className="fala alta" aria-live="polite">
        <PeaoProfessor humor={errado || saiu ? 'pensando' : fim ? 'contente' : 'normal'} />
        <div>
          {doRival && (
            <p>
              O rival jogou {doRival}
              {quantos && `, como ${quantos} dos jogadores nesta posição`}.
            </p>
          )}
          {saiu ? (
            <p>
              <b>Seu repertório não responde a este lance.</b>
            </p>
          ) : fim ? (
            <p>
              <b>O seu repertório vai até aqui.</b>
            </p>
          ) : errado ? (
            <p>
              <b>{errado} não é o que o seu repertório pede aqui.</b> Tente de novo.
            </p>
          ) : minhaVez ? (
            <p>Qual é a sua resposta?</p>
          ) : (
            <p>O rival está pensando.</p>
          )}
          {fim && (
            <p>
              {certos === 1 ? '1 lance lembrado' : `${certos} lances lembrados`} de primeira
              {erros ? `, ${erros === 1 ? '1 errado' : `${erros} errados`}` : ''}.
            </p>
          )}
        </div>
      </div>
      {ultimo > 0 && <p>{numerada(partida.ucis)}</p>}
      {fim ? (
        <>
          <button type="button" className="b forte" onClick={aoRepetir}>
            Praticar de novo
          </button>
          {saiu && (
            <a className="b" href={`#/estudar/montar/${cor}/${partida.ucis.join('-')}`}>
              Montar a minha resposta
            </a>
          )}
          <button type="button" className="b" onClick={() => void jogarDaqui(partida, cor)}>
            Seguir contra um bot
          </button>
        </>
      ) : (
        errado &&
        !mostrou && (
          <button type="button" className="b" onClick={() => setMostrou(true)}>
            Mostrar o lance
          </button>
        )
      )}
      {!partida.ucis.length || fim ? <FaixaDosJogadores base={base} /> : null}
      <p className="suave">
        As respostas do rival seguem a frequência das partidas do Lichess. Este treino não muda o
        seu mapa.
      </p>
    </Mesa>
  );
}
