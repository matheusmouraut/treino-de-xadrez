import { type Cor, type Partida, paraPortugues, type Plano, piorPeca } from '@xadrez/core';
import { type Humor, PeaoProfessor } from '@xadrez/ui';
import { type ReactNode, type RefObject, useState } from 'react';
import { NomeDaClasse, Selo } from '../revisao/Selo.tsx';
import type { Conselho, Falas, Parecer, SituacaoDoPlano } from './pensar.ts';

const NENHUMA_AMEACA = 'Nenhuma ameaça imediata.';

/** O que dizer de um lance do adversário que abriu chance: a resposta fica com a pessoa. */
const motivoDele = (dele: Parecer) =>
  ['erro', 'grave', 'chance-perdida'].includes(dele.classe)
    ? 'Esse lance abriu uma chance para você. Procure.'
    : dele.porque;

function Lance({ parecer, porque }: { parecer: Parecer; porque: string }) {
  return (
    <>
      <Selo classe={parecer.classe} />
      <NomeDaClasse classe={parecer.classe} san={parecer.san} />. {porque}
    </>
  );
}

/** A fala do professor: o urgente primeiro. Sem urgência, o que cada um dos dois lances fez. */
export function Fala(props: {
  falas: Falas | null;
  dica: string | null;
  pensando: boolean;
  falhou: boolean;
  calado: boolean;
  children?: ReactNode;
}) {
  const { humor, textos } = oQueDizer(props);
  return (
    <div className="fala professor" aria-live="polite">
      <PeaoProfessor humor={humor} />
      <div>
        {props.children}
        {textos.map((texto, i) => (
          <p key={i}>{texto}</p>
        ))}
      </div>
    </div>
  );
}

function oQueDizer(props: {
  falas: Falas | null;
  dica: string | null;
  pensando: boolean;
  falhou: boolean;
  calado: boolean;
}): { humor: Humor; textos: ReactNode[] } {
  const { falas, dica, pensando, falhou, calado } = props;
  if (dica) return { humor: 'pensando', textos: [dica] };
  if (calado) return { humor: 'quieto', textos: [''] };
  if (falhou) return { humor: 'quieto', textos: ['Não consegui analisar esta posição.'] };
  if (!falas) return { humor: pensando ? 'pensando' : 'normal', textos: [''] };
  const { aviso, meu, dele } = falas;
  const meuLance = meu && <Lance parecer={meu} porque={meu.porque} />;
  const deleLance = dele && <Lance parecer={dele} porque={motivoDele(dele)} />;
  if (aviso?.tipo === 'meu-erro') {
    return {
      humor: 'alerta',
      textos: [
        meuLance ?? `Seu ${paraPortugues(aviso.lance)} custou caro.`,
        'Dá para voltar e tentar outro.',
      ],
    };
  }
  if (aviso?.tipo === 'chance') {
    return {
      humor: 'pensando',
      textos: [deleLance ?? 'O último lance do adversário abriu uma chance. Procure.'],
    };
  }
  if (aviso?.tipo === 'ameaca') {
    return { humor: 'alerta', textos: meuLance ? [aviso.texto, meuLance] : [aviso.texto] };
  }
  const textos = [meuLance, deleLance].filter((t) => !!t);
  return { humor: 'normal', textos: textos.length ? textos : [NENHUMA_AMEACA] };
}

/** A conversa inteira sobre os dois últimos lances: motivo, princípio, alternativa e o que olhar. */
export function Explicacao(props: {
  caixa: RefObject<HTMLDialogElement | null>;
  falas: Falas | null;
  situacao: SituacaoDoPlano | undefined;
}) {
  const { caixa, falas, situacao } = props;
  const { meu = null, dele = null, aviso = null } = falas ?? {};
  return (
    <dialog
      ref={caixa}
      className="menu explicar"
      aria-labelledby="titulo-da-explicacao"
      onClick={(e) => e.target === e.currentTarget && caixa.current?.close()}
    >
      <form method="dialog">
        <h2 id="titulo-da-explicacao">O que está acontecendo</h2>
        {meu && (
          <section>
            <h3>Seu lance</h3>
            <p>
              <Lance parecer={meu} porque={meu.porque} />
            </p>
            {meu.regra && <p className="regra">{meu.regra}</p>}
            {meu.melhor && (
              <details key={meu.indice}>
                <summary>Ver o que era melhor</summary>
                <p>
                  <b>{meu.melhor.san}</b>. {meu.melhor.porque}
                </p>
                <p className="suave">Linha do motor: {meu.melhor.linha.join(' ')}</p>
              </details>
            )}
          </section>
        )}
        {dele && (
          <section>
            <h3>O lance do adversário</h3>
            <p>
              <Lance parecer={dele} porque={motivoDele(dele)} />
            </p>
          </section>
        )}
        <section>
          <h3>Agora</h3>
          <p>{aviso?.tipo === 'ameaca' ? aviso.texto : NENHUMA_AMEACA}</p>
          {situacao?.tipo === 'seguindo' && (
            <p>
              Seu plano: {situacao.plano.nome.toLowerCase()}. {situacao.passo}.
            </p>
          )}
          <p className="regra">
            Antes de jogar, olhe os xeques, as capturas e as ameaças, suas e do adversário.
          </p>
        </section>
        <button className="b forte">Voltar ao jogo</button>
      </form>
    </dialog>
  );
}

/** O objetivo atual, em uma linha, com a marcha do peão até o fim do plano. */
export function CartaoDoPlano(props: { conselho: Conselho | null; aoEscolher: () => void }) {
  const { conselho, aoEscolher } = props;
  const s = conselho?.situacao;
  const linhas = ((): [string, string] => {
    if (!s) return ['Objetivo', ''];
    if (s.tipo === 'nenhum') {
      return conselho.ofertas.length
        ? [
            conselho.virada ? 'A posição mudou' : 'Sem objetivo',
            `${conselho.ofertas.length === 1 ? 'Há 1 plano' : `Há ${conselho.ofertas.length} planos`} para esta posição.`,
          ]
        : ['Sem objetivo', 'Nenhum plano se destaca agora.'];
    }
    if (s.tipo === 'seguindo') return [s.plano.nome, s.passo];
    if (s.tipo === 'espera') {
      return [
        s.plano.nome,
        s.ameaca ? 'Responda à ameaça primeiro.' : 'O plano espera: há algo mais urgente.',
      ];
    }
    return [
      s.plano.nome,
      s.motivo === 'concluido'
        ? 'Plano concluído.'
        : 'A posição mudou, e este plano deixou de valer.',
    ];
  })();
  return (
    <button type="button" className="plano" disabled={!conselho} onClick={aoEscolher}>
      <span>
        <b>{linhas[0]}</b>
        <span className="suave">{linhas[1]}</span>
      </span>
      {s?.tipo === 'seguindo' && s.total > 1 && (
        <span className="marcha" role="img" aria-label={`Passo ${s.indice + 1} de ${s.total}`}>
          {Array.from({ length: s.total }, (_, i) => (
            <i key={i} data-estado={i < s.indice ? 'feito' : i === s.indice ? 'agora' : 'falta'} />
          ))}
        </span>
      )}
    </button>
  );
}

const NOME_DA_PECA: Record<string, string> = { knight: 'cavalo', bishop: 'bispo', rook: 'torre' };

/** Escolha do plano. "Ainda não sei" abre a comparação e uma rotina para pensar. */
export function EscolhaDoPlano(props: {
  caixa: RefObject<HTMLDialogElement | null>;
  conselho: Conselho | null;
  partida: Partida;
  cor: Cor;
  atual: string | null;
  aoEscolher: (plano: Plano | null) => void;
}) {
  const { caixa, conselho, partida, cor, atual } = props;
  // Fecha antes: a escolha tira o botão da tela, e o navegador desistiria de fechar sozinho.
  const aoEscolher = (plano: Plano | null) => {
    caixa.current?.close();
    props.aoEscolher(plano);
  };
  const [comparar, setComparar] = useState(false);
  const pior = piorPeca(partida.posicao, cor);
  const peca = pior === null ? null : partida.posicao.board.getRole(pior);
  const casa = pior === null ? '' : `${'abcdefgh'[pior % 8]}${(pior >> 3) + 1}`;
  return (
    <dialog
      ref={caixa}
      className="menu planos"
      aria-labelledby="titulo-dos-planos"
      onClick={(e) => e.target === e.currentTarget && caixa.current?.close()}
      onClose={() => setComparar(false)}
    >
      <form method="dialog">
        <h2 id="titulo-dos-planos">Qual é o seu plano?</h2>
        {conselho?.ofertas.map((plano) => (
          <button
            key={plano.id}
            type="button"
            className="ideia"
            aria-current={plano.id === atual ? 'true' : undefined}
            onClick={() => aoEscolher(plano)}
          >
            <b>{plano.nome}</b>
            <span>{plano.ideia}</span>
            {comparar && (
              <span className="suave">
                {plano
                  .passos(cor)
                  .map((p, i) => `${i + 1}. ${p.texto}.`)
                  .join(' ')}
              </span>
            )}
          </button>
        ))}
        {!conselho?.ofertas.length && <p>Nenhum plano conferido pelo motor serve agora.</p>}
        {comparar && (
          <ol className="rotina">
            <li>O que o último lance do adversário quer?</li>
            <li>
              {peca
                ? `Sua peça com menos espaço é ${peca === 'rook' ? 'a' : 'o'} ${NOME_DA_PECA[peca]} de ${casa}. Há casa melhor?`
                : 'Todas as suas peças têm espaço. Qual ainda não participa?'}
            </li>
            <li>Que peão ou casa do adversário é difícil de defender?</li>
            <li>Que avanço de peão abre linhas para você?</li>
          </ol>
        )}
        {!comparar && (
          <button type="button" className="b" onClick={() => setComparar(true)}>
            Ainda não sei
          </button>
        )}
        {atual && (
          <button type="button" className="b" onClick={() => aoEscolher(null)}>
            Jogar sem plano
          </button>
        )}
        <button className="ligacao">Fechar</button>
      </form>
    </dialog>
  );
}
