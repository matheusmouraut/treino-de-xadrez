import '@lichess-org/chessground/assets/chessground.base.css';
import type { Api } from '@lichess-org/chessground/api';
import { Chessground } from '@lichess-org/chessground/chessground';
import type { DrawShape } from '@lichess-org/chessground/draw';
import type { Key } from '@lichess-org/chessground/types';
import type { Classe, Cor, Marca, Peca } from '@xadrez/core';
import { type KeyboardEvent, useEffect, useEffectEvent, useRef, useState } from 'react';
import { Selo } from '../revisao/Selo.tsx';

const NOMES: Record<Peca, [nome: string, feminino: boolean]> = {
  pawn: ['peão', false],
  knight: ['cavalo', false],
  bishop: ['bispo', false],
  rook: ['torre', true],
  queen: ['dama', true],
  king: ['rei', false],
};
const SETAS: Record<string, [coluna: number, fileira: number]> = {
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};

const PINCEL = { foco: 'blue', bloqueada: 'yellow', coberta: 'red' } as const;

export type PropsDoTabuleiro = {
  fen: string;
  orientacao?: Cor;
  ultimo?: string | undefined;
  xeque?: boolean;
  /** Vazio quando a pessoa não pode mover. */
  minhaCor?: Cor | undefined;
  vez: Cor;
  destinos?: Map<string, string[]>;
  aoJogar?: (de: string, para: string) => void;
  anotando?: boolean;
  /** Qualquer toque em casa, com ou sem peça. Serve para treino de visão. */
  aoTocar?: (casa: string) => void;
  coordenadas?: boolean;
  mostrarDestinos?: boolean;
  /** Mudar este número devolve as peças ao lugar, por exemplo ao cancelar uma promoção. */
  versao?: number;
  nome?: string;
  /** Casas para destacar. */
  marcas?: readonly (string | Marca)[];
  /** Setas de origem e destino, em UCI. */
  setas?: readonly string[];
  /** Classe de um lance, sobre a casa onde a peça parou. O primeiro também tinge o último lance. */
  selos?: readonly SeloNaCasa[] | undefined;
};
export type SeloNaCasa = { casa: string; classe: Classe };

/** Canto de cima e da direita da casa, sem sair do tabuleiro. */
function cantoDaCasa(casa: string, orientacao: Cor) {
  const [c, f] = ['abcdefgh'.indexOf(casa.charAt(0)), Number(casa.charAt(1)) - 1];
  const [x, y] = orientacao === 'white' ? [c, 7 - f] : [7 - c, f];
  return {
    left: `${Math.min(95.2, (x + 1) * 12.5 - 2.4)}%`,
    top: `${Math.max(4.8, y * 12.5 + 2.4)}%`,
  };
}

export function Tabuleiro(props: PropsDoTabuleiro) {
  const { fen, orientacao = 'white', ultimo, xeque = false, minhaCor, vez, destinos } = props;
  const { anotando = false, coordenadas = true, mostrarDestinos = true, versao = 0 } = props;
  const caixa = useRef<HTMLDivElement>(null);
  const api = useRef<Api>(null);
  const primeiraAnotacao = useRef<Key>(undefined);
  const [cursor, setCursor] = useState<Key | null>(null);
  const [falado, setFalado] = useState('');

  const aoMover = useEffectEvent((de: string, para: string) => props.aoJogar?.(de, para));
  // Modo de anotação: um toque marca a origem, outro o destino. Dois na mesma casa fazem círculo.
  const aoTocar = useEffectEvent((casa: Key) => {
    props.aoTocar?.(casa);
    if (!anotando || !api.current) return;
    const { shapes } = api.current.state.drawable;
    const origem = primeiraAnotacao.current;
    if (!origem) {
      primeiraAnotacao.current = casa;
      api.current.setAutoShapes([{ orig: casa, brush: 'yellow' }]);
      return;
    }
    primeiraAnotacao.current = undefined;
    const nova: DrawShape =
      origem === casa
        ? { orig: casa, brush: 'green' }
        : { orig: origem, dest: casa, brush: 'green' };
    const iguais = (s: DrawShape) => s.orig === nova.orig && s.dest === nova.dest;
    api.current.setAutoShapes([]);
    api.current.setShapes(
      shapes.some(iguais) ? shapes.filter((s) => !iguais(s)) : [...shapes, nova],
    );
  });

  // Já abre na posição certa, sem animar a partir da inicial.
  const comecoDoTabuleiro = useEffectEvent(() => ({ fen, orientation: orientacao }));

  useEffect(() => {
    if (!caixa.current) return;
    const tabuleiro = Chessground(caixa.current, {
      ...comecoDoTabuleiro(),
      animation: {
        enabled: !matchMedia('(prefers-reduced-motion: reduce)').matches,
        duration: 170,
      },
      movable: { free: false, showDests: true, events: { after: (de, para) => aoMover(de, para) } },
      premovable: { enabled: true, showDests: true },
      draggable: { showGhost: true },
      events: { select: (casa) => aoTocar(casa) },
      drawable: {
        brushes: {
          green: { key: 'g', color: 'var(--ac)', opacity: 1, lineWidth: 11 },
          red: { key: 'r', color: 'var(--ruim)', opacity: 1, lineWidth: 11 },
          blue: { key: 'b', color: 'var(--se)', opacity: 1, lineWidth: 11 },
          yellow: { key: 'y', color: 'var(--tn)', opacity: 1, lineWidth: 11 },
        },
      },
    });
    api.current = tabuleiro;
    return () => {
      tabuleiro.destroy();
      api.current = null;
    };
  }, []);

  useEffect(() => {
    const tabuleiro = api.current;
    if (!tabuleiro) return;
    if (!anotando) {
      primeiraAnotacao.current = undefined;
      tabuleiro.setAutoShapes([]);
    }
    const livre = anotando ? undefined : minhaCor;
    tabuleiro.set({
      fen,
      orientation: orientacao,
      turnColor: vez,
      check: xeque && vez,
      lastMove: ultimo ? [ultimo.slice(0, 2) as Key, ultimo.slice(2, 4) as Key] : [],
      viewOnly: false,
      selectable: { enabled: true },
      draggable: { enabled: !!livre },
      movable: {
        ...(livre && { color: livre }),
        dests: livre ? ((destinos ?? new Map()) as Map<Key, Key[]>) : new Map(),
        showDests: mostrarDestinos,
      },
      premovable: { enabled: !!livre, showDests: mostrarDestinos },
      // Ligado, o chessground apaga as marcas a cada toque.
      drawable: { enabled: !anotando },
    });
    if (livre && vez === minhaCor) tabuleiro.playPremove();
    else if (!livre) tabuleiro.cancelPremove();
  }, [fen, orientacao, vez, xeque, ultimo, minhaCor, destinos, anotando, mostrarDestinos, versao]);

  useEffect(() => {
    api.current?.set({
      highlight: { custom: cursor ? new Map([[cursor, 'cursor']]) : new Map() },
    });
  }, [cursor]);

  const { marcas, setas } = props;
  useEffect(() => {
    if (anotando) return;
    api.current?.setAutoShapes([
      ...(marcas ?? []).map((m) =>
        typeof m === 'string'
          ? { orig: m as Key, brush: 'blue' }
          : { orig: m.casa as Key, brush: PINCEL[m.tom] },
      ),
      ...(setas ?? []).map((uci) => ({
        orig: uci.slice(0, 2) as Key,
        dest: uci.slice(2, 4) as Key,
        brush: 'green',
      })),
    ]);
  }, [marcas, setas, anotando, fen]);

  const descrever = (casa: Key): string => {
    const peca = api.current?.state.pieces.get(casa);
    if (!peca) return `${casa}, vazia`;
    const [nome, feminino] = NOMES[peca.role];
    const cor = peca.color === 'white' ? 'branc' : 'pret';
    return `${casa}, ${nome} ${cor}${feminino ? 'a' : 'o'}`;
  };

  const aoTeclar = (evento: KeyboardEvent) => {
    const passo = SETAS[evento.key];
    const lado = orientacao === 'white' ? 1 : -1;
    if (passo) {
      evento.preventDefault();
      const atual = cursor ?? (orientacao === 'white' ? 'e2' : 'e7');
      const coluna = 'abcdefgh'.indexOf(atual.charAt(0)) + passo[0] * lado * (cursor ? 1 : 0);
      const fileira = Number(atual.charAt(1)) + passo[1] * lado * (cursor ? 1 : 0);
      const casa =
        `${'abcdefgh'[Math.min(7, Math.max(0, coluna))]}${Math.min(8, Math.max(1, fileira))}` as Key;
      setCursor(casa);
      setFalado(descrever(casa));
    } else if ((evento.key === 'Enter' || evento.key === ' ') && cursor) {
      evento.preventDefault();
      api.current?.selectSquare(cursor);
      const escolhida = api.current?.state.selected;
      const quantos = escolhida ? (destinos?.get(escolhida)?.length ?? 0) : 0;
      if (escolhida) setFalado(`${descrever(escolhida)}, escolhida, ${quantos} lances possíveis`);
    } else if (evento.key === 'Escape') {
      api.current?.cancelMove();
      setCursor(null);
    }
  };

  return (
    <div
      className="tabuleiro"
      data-coordenadas={coordenadas}
      data-classe={props.selos?.[0]?.classe}
      role="application"
      aria-label={`${props.nome ?? 'Tabuleiro'}. Setas movem o cursor, Enter escolhe a casa`}
      tabIndex={0}
      onKeyDown={aoTeclar}
      onBlur={() => setCursor(null)}
    >
      <div ref={caixa} />
      {props.selos?.map(({ casa, classe }) => (
        <span
          key={`${casa}${classe}${fen}`}
          className="selo-na-casa"
          aria-hidden="true"
          style={cantoDaCasa(casa, orientacao)}
        >
          <Selo classe={classe} />
        </span>
      ))}
      <p className="oculto" aria-live="assertive">
        {falado}
      </p>
    </div>
  );
}

/** Tabuleiro parado, para prévia. */
export function Miniatura({ fen, orientacao }: { fen: string; orientacao?: Cor }) {
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!caixa.current) return;
    const tabuleiro = Chessground(caixa.current, {
      fen,
      orientation: orientacao ?? 'white',
      viewOnly: true,
      coordinates: false,
      animation: { enabled: false },
    });
    return () => tabuleiro.destroy();
  }, [fen, orientacao]);
  return (
    <div className="tabuleiro" aria-hidden="true">
      <div ref={caixa} />
    </div>
  );
}
