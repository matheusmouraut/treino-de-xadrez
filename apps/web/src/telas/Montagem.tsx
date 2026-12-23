import {
  abrirMontagem,
  type Casa,
  type Cor,
  fecharMontagem,
  FEN_INICIAL,
  type Montagem,
  type Peca,
  pecaNaCasa,
  type PecaMontada,
  porNaCasa,
  type Roque,
  roquesPossiveis,
  TABULEIRO_VAZIO,
} from '@xadrez/core';
import { DesenhoDePeca } from '@xadrez/ui';
import { useReducer, useState } from 'react';
import { usePreferencias } from '../dados/preferencias.ts';
import { irPara } from '../rotas.ts';
import { Mesa } from '../tabuleiro/Mesa.tsx';
import { Tabuleiro } from '../tabuleiro/Tabuleiro.tsx';

type Ferramenta = 'mover' | 'apagar' | PecaMontada;

const PECAS: [Peca, nome: string, feminino: boolean][] = [
  ['king', 'Rei', false],
  ['queen', 'Dama', true],
  ['rook', 'Torre', true],
  ['bishop', 'Bispo', false],
  ['knight', 'Cavalo', false],
  ['pawn', 'Peão', false],
];
const NOMES_DOS_ROQUES: Record<Roque, string> = {
  K: 'Brancas, pequeno',
  Q: 'Brancas, grande',
  k: 'Pretas, pequeno',
  q: 'Pretas, grande',
};
const nomeDaCor = (cor: Cor, feminino: boolean) =>
  `${cor === 'white' ? 'branc' : 'pret'}${feminino ? 'a' : 'o'}`;

type Estado = { montagem: Montagem; ferramenta: Ferramenta; levando: Casa | null };
type Acao =
  | { tipo: 'mudar'; mudancas: Partial<Montagem> }
  | { tipo: 'escolher'; ferramenta: Ferramenta }
  | { tipo: 'tocar'; casa: Casa };

/** Tudo passa por aqui, em ordem: dois toques rápidos não se desfazem. */
function reduzir(estado: Estado, acao: Acao): Estado {
  const { montagem, ferramenta, levando } = estado;
  if (acao.tipo === 'escolher') return { ...estado, ferramenta: acao.ferramenta, levando: null };
  if (acao.tipo === 'mudar') {
    return { ...estado, montagem: { ...montagem, ...acao.mudancas }, levando: null };
  }
  const { casa } = acao;
  const { pecas } = montagem;
  const ficar = (novas: string): Estado => ({
    ...estado,
    montagem: { ...montagem, pecas: novas },
    levando: null,
  });
  if (ferramenta === 'apagar') return ficar(porNaCasa(pecas, casa, null));
  const atual = pecaNaCasa(pecas, casa);
  if (ferramenta !== 'mover') {
    // Tocar de novo com a mesma peça tira: corrige o engano sem trocar de ferramenta.
    const igual = atual?.cor === ferramenta.cor && atual.peca === ferramenta.peca;
    return ficar(porNaCasa(pecas, casa, igual ? null : ferramenta));
  }
  if (!levando) return { ...estado, levando: atual ? casa : null };
  if (casa === levando) return { ...estado, levando: null };
  return ficar(porNaCasa(porNaCasa(pecas, levando, null), casa, pecaNaCasa(pecas, levando)));
}

/** Monta uma posição peça por peça e leva para a análise. */
export function MontarPosicao({ fen }: { fen: string | null }) {
  const { coordenadas, pecas: jogo } = usePreferencias();
  const [{ montagem, ferramenta, levando }, agir] = useReducer(reduzir, fen, (inicio): Estado => ({
    montagem: abrirMontagem(inicio ?? FEN_INICIAL),
    ferramenta: 'mover',
    levando: null,
  }));
  const [lado, setLado] = useState<Cor>('white');
  const { pecas, vez, roques } = montagem;
  const fechada = fecharMontagem(montagem);
  const podem = roquesPossiveis(pecas);

  const mudar = (mudancas: Partial<Montagem>) => agir({ tipo: 'mudar', mudancas });
  const escolher = (nova: Ferramenta) => agir({ tipo: 'escolher', ferramenta: nova });

  return (
    <Mesa
      solta
      titulo="Montar posição"
      tabuleiro={
        <Tabuleiro
          nome="Tabuleiro em montagem"
          fen={pecas}
          orientacao={lado}
          vez={vez}
          coordenadas={coordenadas}
          marcas={levando ? [levando] : []}
          aoTocar={(casa) => agir({ tipo: 'tocar', casa: casa as Casa })}
        />
      }
    >
      <div className="topo-da-aula">
        <p className="titulo">Montar posição</p>
        <a className="ligacao" href="#/analise">
          Voltar à análise
        </a>
      </div>
      <div className="paleta" role="group" aria-label="O que o toque faz">
        {(['white', 'black'] as const).map((cor) => (
          <div key={cor}>
            {PECAS.map(([peca, nome, feminino]) => (
              <button
                key={peca}
                type="button"
                aria-label={`${nome} ${nomeDaCor(cor, feminino)}`}
                aria-pressed={
                  typeof ferramenta === 'object' &&
                  ferramenta.cor === cor &&
                  ferramenta.peca === peca
                }
                onClick={() => escolher({ cor, peca })}
              >
                <DesenhoDePeca peca={peca} cor={cor} jogo={jogo} />
              </button>
            ))}
          </div>
        ))}
        <div className="opcoes">
          {(
            [
              ['mover', 'Mover'],
              ['apagar', 'Apagar'],
            ] as const
          ).map(([qual, nome]) => (
            <button
              key={qual}
              type="button"
              className="opcao"
              aria-pressed={ferramenta === qual}
              onClick={() => escolher(qual)}
            >
              {nome}
            </button>
          ))}
        </div>
      </div>
      <p className="suave">
        {ferramenta === 'mover'
          ? levando
            ? `Toque na casa de chegada da peça de ${levando}.`
            : 'Toque na peça e depois na casa de chegada.'
          : ferramenta === 'apagar'
            ? 'Toque nas peças que saem.'
            : 'Toque nas casas onde a peça entra. Tocar de novo tira.'}
      </p>
      <fieldset>
        <legend className="titulo">Quem joga</legend>
        <div className="opcoes">
          {(
            [
              ['white', 'Brancas'],
              ['black', 'Pretas'],
            ] as const
          ).map(([cor, nome]) => (
            <label key={cor} className="opcao">
              <input
                type="radio"
                name="vez"
                checked={vez === cor}
                onChange={() => mudar({ vez: cor })}
              />
              {nome}
            </label>
          ))}
        </div>
      </fieldset>
      {podem.length > 0 && (
        <fieldset>
          <legend className="titulo">Ainda pode rocar</legend>
          <div className="opcoes">
            {podem.map((r) => (
              <label key={r} className="opcao">
                <input
                  type="checkbox"
                  checked={roques.includes(r)}
                  onChange={(e) =>
                    mudar({
                      roques: e.target.checked ? [...roques, r] : roques.filter((x) => x !== r),
                    })
                  }
                />
                {NOMES_DOS_ROQUES[r]}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="acoes">
        <button type="button" className="b" onClick={() => mudar(abrirMontagem(FEN_INICIAL))}>
          Posição inicial
        </button>
        <button
          type="button"
          className="b"
          onClick={() => mudar({ pecas: TABULEIRO_VAZIO, roques: [] })}
        >
          Esvaziar
        </button>
        <button
          type="button"
          className="b"
          onClick={() => setLado(lado === 'white' ? 'black' : 'white')}
        >
          Girar
        </button>
      </div>
      <p role="status">{'erro' in fechada ? fechada.erro : ''}</p>
      <button
        type="button"
        className="b forte"
        disabled={'erro' in fechada}
        onClick={() => 'fen' in fechada && irPara(`analise/fen/${encodeURIComponent(fechada.fen)}`)}
      >
        Analisar esta posição
      </button>
    </Mesa>
  );
}
