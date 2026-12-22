import { type Cor, type Partida, paraPortugues, type Plano, piorPeca } from '@xadrez/core';
import { type Humor, PeaoProfessor } from '@xadrez/ui';
import { type ReactNode, type RefObject, useState } from 'react';
import type { Conselho } from './pensar.ts';

/** A fala do professor. Uma coisa por vez, a mais urgente. */
export function Fala(props: {
  conselho: Conselho | null;
  pensando: boolean;
  falhou: boolean;
  dadas: number;
  calado: boolean;
  children?: ReactNode;
}) {
  const { conselho, pensando, falhou, dadas, calado } = props;
  const { humor, texto } =
    calado && !dadas
      ? ({ humor: 'quieto', texto: '' } as const)
      : oQueDizer(conselho, pensando, falhou, dadas);
  return (
    <div className="fala professor" aria-live="polite">
      <PeaoProfessor humor={humor} />
      <div>
        {props.children}
        <p>{texto}</p>
      </div>
    </div>
  );
}

function oQueDizer(
  conselho: Conselho | null,
  pensando: boolean,
  falhou: boolean,
  dadas: number,
): { humor: Humor; texto: string } {
  if (falhou) return { humor: 'quieto', texto: 'Não consegui analisar esta posição.' };
  if (!conselho) return { humor: pensando ? 'pensando' : 'normal', texto: '' };
  if (dadas > 0 && conselho.dicas) {
    return { humor: 'pensando', texto: conselho.dicas[dadas - 1] as string };
  }
  const { aviso } = conselho;
  if (aviso?.tipo === 'meu-erro') {
    const lance = paraPortugues(aviso.lance);
    const motivo = aviso.comentario?.texto;
    return {
      humor: 'alerta',
      texto: motivo
        ? `Seu ${lance}: ${motivo.charAt(0).toLowerCase()}${motivo.slice(1)} Dá para voltar.`
        : `Seu ${lance} custou ${Math.round(aviso.perda)} pontos de chance. Dá para voltar.`,
    };
  }
  if (aviso?.tipo === 'chance') {
    return { humor: 'pensando', texto: 'O último lance do adversário abriu uma chance. Procure.' };
  }
  if (aviso?.tipo === 'ameaca') return { humor: 'alerta', texto: aviso.texto };
  return { humor: 'normal', texto: 'Nenhuma ameaça imediata.' };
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
