import { attacks } from 'chessops/attacks';
import type { Chess } from 'chessops/chess';
import { SquareSet } from 'chessops/squareSet';
import type { Color, Role, SquareName } from 'chessops/types';
import { makeSquare, opposite, parseSquare, squareFile } from 'chessops/util';
import {
  ehPassado,
  espelhar,
  type Estrutura,
  fileiraDe,
  lerEstrutura,
  peoes,
} from './estrutura.ts';
import { ganhoEm, lerUci, saldo, VALOR_DA_PECA } from './fatos.ts';
import { lancesLegais } from './partida.ts';

/**
 * Planos por estrutura. Um plano diz a ideia em uma frase, os passos e quando deixou de valer.
 * Ele não sabe se é bom: quem decide isso é o motor, que testa os lances do próximo passo.
 */
export type Passo = {
  texto: string;
  /** Lances que cumprem ou aproximam o passo. */
  lances: (posicao: Chess, cor: Color) => string[];
  feito: (posicao: Chess, cor: Color) => boolean;
};
export type Plano = {
  id: string;
  nome: string;
  ideia: string;
  /** Do mais específico (3) ao mais geral (1). Os específicos aparecem antes. */
  peso: 1 | 2 | 3;
  vale: (e: Estrutura, posicao: Chess, cor: Color) => boolean;
  passos: (cor: Color) => Passo[];
};

type Mudanca = { de: number; para: number; peca: Role; captura: Role | null; depois: Chess };

const ver = (posicao: Chess, uci: string): Mudanca => {
  const lance = lerUci(posicao, uci);
  const depois = posicao.clone();
  depois.play(lance);
  const alvo = posicao.board.get(lance.to);
  return {
    de: lance.from,
    para: lance.to,
    peca: posicao.board.getRole(lance.from) as Role,
    captura: alvo && alvo.color !== posicao.turn ? alvo.role : null,
    depois,
  };
};
/** Lances legais que passam no filtro. */
const lances =
  (serve: (m: Mudanca, posicao: Chess, cor: Color) => boolean) =>
  (posicao: Chess, cor: Color): string[] =>
    posicao.turn === cor
      ? lancesLegais(posicao).filter((u) => serve(ver(posicao, u), posicao, cor))
      : [];

const casa = (nome: SquareName, cor: Color) => parseSquare(espelhar(nome, cor));
const ehRoque = (m: Mudanca, posicao: Chess) =>
  m.peca === 'king' && posicao.board.rook.has(m.para) && !m.captura;
const peaoEm = (posicao: Chess, cor: Color, nome: SquareName) =>
  peoes(posicao, cor).has(casa(nome, cor));
const pecaEm = (posicao: Chess, cor: Color, peca: Role, nome: SquareName) =>
  posicao.board.pieces(cor, peca).has(casa(nome, cor));
const vai = (peca: Role, nome: SquareName) =>
  lances((m, _, cor) => m.peca === peca && m.para === casa(nome, cor));

/** Quantas casas a peça alcança sem cair em casa de peão adversário. */
function atividade(posicao: Chess, de: number): number {
  const peca = posicao.board.get(de);
  if (!peca) return 0;
  let atacadas = SquareSet.empty();
  for (const p of peoes(posicao, opposite(peca.color))) {
    atacadas = atacadas.union(
      attacks({ role: 'pawn', color: opposite(peca.color) }, p, posicao.board.occupied),
    );
  }
  return attacks(peca, de, posicao.board.occupied)
    .diff(posicao.board[peca.color])
    .diff(atacadas)
    .size();
}

/** A peça menor ou torre com menos casas. */
export function piorPeca(posicao: Chess, cor: Color): number | null {
  const candidatas = [...posicao.board[cor]].filter((c) =>
    ['knight', 'bishop', 'rook'].includes(posicao.board.getRole(c) as Role),
  );
  const ordenadas = candidatas
    .map((c) => ({ c, a: atividade(posicao, c) }))
    .sort((x, y) => x.a - y.a);
  const pior = ordenadas[0];
  return pior && pior.a <= 3 ? pior.c : null;
}

const troca = lances(
  (m, posicao) =>
    !!m.captura &&
    m.captura !== 'pawn' &&
    m.peca !== 'pawn' &&
    Math.abs(VALOR_DA_PECA[m.captura] - VALOR_DA_PECA[m.peca]) <= 1 &&
    ganhoEm(m.depois, m.para) <= VALOR_DA_PECA[m.captura] &&
    posicao.board.occupied.size() > 4,
);
const ofereceTroca = lances((m, posicao, cor) => {
  if (m.captura || m.peca === 'pawn' || m.peca === 'king') return false;
  const ataca = attacks({ role: m.peca, color: cor }, m.para, m.depois.board.occupied);
  const iguais = posicao.board.pieces(opposite(cor), m.peca);
  return ataca.intersects(iguais) && ganhoEm(m.depois, m.para) === 0;
});
const juntar =
  (...fontes: Passo['lances'][]): Passo['lances'] =>
  (posicao, cor) => [...new Set(fontes.flatMap((f) => f(posicao, cor)))];

const colunaAberta = (posicao: Chess, coluna: number) =>
  posicao.board.pawn.intersect(SquareSet.fromFile(coluna)).isEmpty();
const semPeaoB = (posicao: Chess, cor: Color) =>
  peoes(posicao, cor).intersect(SquareSet.fromFile(1)).isEmpty();
const nuncaFeito = () => false;
/** Escreve uma casa do ponto de vista de quem joga. */
const c = (nome: SquareName, cor: Color) => espelhar(nome, cor);

export const PLANOS: Plano[] = [
  {
    id: 'desenvolver',
    nome: 'Terminar o desenvolvimento',
    ideia: 'Tire cavalos e bispos das casas iniciais e proteja o rei antes de atacar.',
    peso: 3,
    vale: (e) =>
      e.fase === 'abertura' && (e.porDesenvolver.length > 0 || (e.reiNoCentro && e.podeRocar)),
    passos: () => [
      {
        texto: 'Desenvolver cavalos e bispos',
        feito: (p, cor) => lerEstrutura(p, cor).porDesenvolver.length <= 1,
        lances: lances(
          (m, p, cor) =>
            lerEstrutura(p, cor).porDesenvolver.includes(makeSquare(m.de)) ||
            // Peão central que abre caminho para um bispo.
            (m.peca === 'pawn' && [3, 4].includes(squareFile(m.de)) && !m.captura),
        ),
      },
      {
        texto: 'Rocar',
        feito: (p, cor) => {
          const e = lerEstrutura(p, cor);
          return !e.reiNoCentro;
        },
        lances: lances(
          (m, p, cor) =>
            ehRoque(m, p) || lerEstrutura(p, cor).porDesenvolver.includes(makeSquare(m.de)),
        ),
      },
    ],
  },
  {
    id: 'carlsbad-minoria',
    nome: 'Ataque de minoria',
    ideia: 'Seus dois peões da ala da dama avançam contra três para deixar um peão fraco.',
    peso: 3,
    vale: (e, p, cor) =>
      e.carlsbad === 'minoria' &&
      !e.porDesenvolver.length &&
      peoes(p, cor).intersect(SquareSet.fromFile(1)).nonEmpty(),
    passos: (cor) => [
      {
        texto: `Preparar e jogar o peão para ${c('b4', cor)}`,
        feito: (p, x) => peaoEm(p, x, 'b4') || peaoEm(p, x, 'b5') || semPeaoB(p, x),
        lances: lances(
          (m, p, x) =>
            (m.peca === 'pawn' && [casa('b4', x), casa('a3', x)].includes(m.para)) ||
            (m.peca === 'rook' && m.para === casa('b1', x) && !peaoEm(p, x, 'b4')),
        ),
      },
      {
        texto: `Avançar até ${c('b5', cor)}`,
        feito: (p, x) => peaoEm(p, x, 'b5') || semPeaoB(p, x),
        lances: lances(
          (m, _, x) =>
            (m.peca === 'pawn' && [casa('b5', x), casa('a4', x)].includes(m.para)) ||
            (m.peca === 'rook' && m.para === casa('b1', x)),
        ),
      },
      {
        texto: `Trocar em ${espelhar('c6', cor)} e atacar o peão que sobrar`,
        feito: (p, x) => !peaoEm(p, x, 'b5') && !peaoEm(p, x, 'b4'),
        lances: lances(
          (m, _, x) => m.para === casa('c6', x) || (m.peca === 'rook' && squareFile(m.para) === 2),
        ),
      },
    ],
  },
  {
    id: 'carlsbad-centro',
    nome: 'Ruptura no centro',
    ideia: 'Prepare o avanço do peão do rei para abrir linhas quando suas peças estiverem prontas.',
    peso: 3,
    vale: (e, p, cor) => e.carlsbad === 'minoria' && !e.reiNoCentro && peaoEm(p, cor, 'e3'),
    passos: (cor) => [
      {
        texto: `Apoiar a casa ${c('e4', cor)} com peão ou torre`,
        feito: (p, x) => peaoEm(p, x, 'f3') || pecaEm(p, x, 'rook', 'e1') || !peaoEm(p, x, 'e3'),
        lances: juntar(vai('pawn', 'f3'), vai('rook', 'e1')),
      },
      {
        texto: `Avançar o peão para ${c('e4', cor)}`,
        feito: (p, x) => peaoEm(p, x, 'e4') || !peaoEm(p, x, 'e3'),
        lances: juntar(vai('pawn', 'e4'), vai('rook', 'e1'), vai('rook', 'd1')),
      },
    ],
  },
  {
    id: 'carlsbad-cavalo',
    nome: 'Cavalo no centro',
    ideia: 'Com a coluna do rei semiaberta, leve um cavalo ao posto avançado e olhe para o rei.',
    peso: 3,
    vale: (e) => e.carlsbad === 'maioria-central' && !e.reiNoCentro,
    passos: (cor) => [
      {
        texto: `Pôr uma torre na coluna e, em ${c('e1', cor)}`,
        feito: (p, x) => pecaEm(p, x, 'rook', 'e1'),
        lances: vai('rook', 'e1'),
      },
      {
        texto: `Levar um cavalo a ${c('e5', cor)}`,
        feito: (p, x) => pecaEm(p, x, 'knight', 'e5'),
        lances: lances(
          (m, _, x) =>
            m.peca === 'knight' &&
            (m.para === casa('e5', x) ||
              attacks({ role: 'knight', color: x }, m.para, m.depois.board.occupied).has(
                casa('e5', x),
              )),
        ),
      },
    ],
  },
  {
    id: 'isolado-meu',
    nome: 'Jogar com o peão isolado',
    ideia: 'O peão isolado dá espaço e linhas abertas. Use as peças antes de trocar tudo.',
    peso: 3,
    vale: (e, p) => !!e.peaoIsoladoD && e.fase !== 'final' && p.board.queen.size() === 2,
    passos: (cor) => [
      {
        texto: `Ocupar ${c('e5', cor)} com um cavalo ou pôr a torre atrás do centro`,
        feito: (p, x) =>
          pecaEm(p, x, 'knight', 'e5') || pecaEm(p, x, 'rook', 'e1') || !peaoEm(p, x, 'd4'),
        lances: juntar(vai('knight', 'e5'), vai('rook', 'e1'), vai('rook', 'd1')),
      },
      {
        texto: `Avançar o peão para ${c('d5', cor)} quando ele estiver apoiado`,
        feito: (p, x) => !peaoEm(p, x, 'd4'),
        lances: juntar(vai('pawn', 'd5'), vai('rook', 'd1')),
      },
    ],
  },
  {
    id: 'isolado-dele',
    nome: 'Bloquear o peão isolado',
    ideia: 'Pare o peão com uma peça na frente, troque peças e ataque o peão no final.',
    peso: 3,
    vale: (_, p, cor) => !!lerEstrutura(p, opposite(cor)).peaoIsoladoD,
    passos: (cor) => [
      {
        texto: `Ocupar ${c('d4', cor)}, a casa na frente do peão`,
        feito: (p, x) => {
          const quem = p.board.get(casa('d4', x));
          return quem?.color === x && quem.role !== 'pawn';
        },
        lances: lances(
          (m, _, x) =>
            m.peca !== 'pawn' &&
            m.peca !== 'king' &&
            (m.para === casa('d4', x) ||
              (m.peca === 'knight' &&
                attacks({ role: 'knight', color: x }, m.para, m.depois.board.occupied).has(
                  casa('d4', x),
                ))),
        ),
      },
      {
        texto: 'Trocar peças',
        feito: (p) => p.board.occupied.diff(p.board.pawn).size() <= 6,
        lances: juntar(troca, ofereceTroca),
      },
    ],
  },
  {
    id: 'simplificar',
    nome: 'Trocar peças com vantagem',
    ideia: 'Você tem material a mais. Cada troca igual deixa a vantagem mais fácil de usar.',
    peso: 2,
    vale: (e, p) => e.saldo >= 3 && p.board.occupied.diff(p.board.pawn).size() > 4,
    passos: () => [
      {
        texto: 'Trocar peças iguais, sem trocar todos os peões',
        feito: (p) => p.board.occupied.diff(p.board.pawn).size() <= 4,
        lances: juntar(troca, ofereceTroca),
      },
    ],
  },
  {
    id: 'peao-passado',
    nome: 'Levar o peão passado',
    ideia: 'Nenhum peão adversário pode parar o seu. Avance com apoio.',
    peso: 2,
    vale: (e) => e.fase === 'final' && e.passados.length > 0,
    passos: () => [
      {
        texto: 'Avançar o peão passado ou apoiá-lo com rei ou torre',
        feito: nuncaFeito,
        lances: lances((m, p, cor) => {
          if (m.peca === 'pawn') return ehPassado(p, m.de, cor);
          const passado = [...peoes(p, cor)].find((x) => ehPassado(p, x, cor));
          if (passado === undefined) return false;
          if (m.peca === 'rook') {
            return (
              squareFile(m.para) === squareFile(passado) &&
              fileiraDe(m.para, cor) < fileiraDe(passado, cor)
            );
          }
          return m.peca === 'king' && distancia(m.para, passado) < distancia(m.de, passado);
        }),
      },
    ],
  },
  {
    id: 'rei-ativo',
    nome: 'Ativar o rei',
    ideia: 'Com poucas peças o rei fica seguro e vira atacante. Leve-o ao centro.',
    peso: 2,
    vale: (e, p, cor) => {
      const rei = p.board.kingOf(cor);
      return (
        e.fase === 'final' && p.board.queen.isEmpty() && rei !== undefined && aoCentro(rei) > 1
      );
    },
    passos: () => [
      {
        texto: 'Aproximar o rei do centro',
        feito: (p, cor) => aoCentro(p.board.kingOf(cor) as number) <= 1,
        lances: lances(
          (m, p) =>
            m.peca === 'king' && !ehRoque(m, p) && passosAoCentro(m.para) < passosAoCentro(m.de),
        ),
      },
    ],
  },
  {
    id: 'coluna-aberta',
    nome: 'Dominar a coluna aberta',
    ideia: 'Torres rendem em colunas sem peões. Ocupe a coluna antes do adversário.',
    peso: 2,
    vale: (e, p, cor) =>
      e.abertas.length > 0 &&
      p.board.pieces(cor, 'rook').nonEmpty() &&
      e.porDesenvolver.length <= 1,
    passos: () => [
      {
        texto: 'Pôr uma torre na coluna aberta',
        feito: (p, cor) =>
          [...p.board.pieces(cor, 'rook')].some((r) => colunaAberta(p, squareFile(r))),
        lances: lances(
          (m, p) =>
            m.peca === 'rook' &&
            colunaAberta(p, squareFile(m.para)) &&
            squareFile(m.de) !== squareFile(m.para),
        ),
      },
      {
        texto: 'Dobrar as torres ou entrar na sétima fileira',
        feito: (p, cor) => [...p.board.pieces(cor, 'rook')].some((r) => fileiraDe(r, cor) === 7),
        lances: lances(
          (m, p, cor) =>
            m.peca === 'rook' &&
            colunaAberta(p, squareFile(m.para)) &&
            (fileiraDe(m.para, cor) === 7 ||
              p.board
                .pieces(cor, 'rook')
                .without(m.de)
                .intersects(SquareSet.fromFile(squareFile(m.para)))),
        ),
      },
    ],
  },
  {
    id: 'rei-no-centro',
    nome: 'Atacar o rei no centro',
    ideia: 'O rei adversário ainda não rocou. Abra linhas antes que ele se proteja.',
    peso: 2,
    vale: (e, p, cor) => {
      const dele = lerEstrutura(p, opposite(cor));
      return (
        e.fase !== 'final' &&
        !e.reiNoCentro &&
        dele.reiNoCentro &&
        p.board.pieces(cor, 'queen').nonEmpty() &&
        p.fullmoves >= 8
      );
    },
    passos: () => [
      {
        texto: 'Abrir o centro com peão ou pôr torre na coluna do rei',
        feito: nuncaFeito,
        lances: lances((m, p, cor) => {
          const rei = p.board.kingOf(opposite(cor)) as number;
          const central = [2, 3, 4, 5].includes(squareFile(m.para));
          return (
            (m.peca === 'pawn' && central && (!!m.captura || fileiraDe(m.para, cor) >= 4)) ||
            (m.peca === 'rook' && squareFile(m.para) === squareFile(rei))
          );
        }),
      },
    ],
  },
  {
    id: 'pior-peca',
    nome: 'Melhorar a pior peça',
    ideia: 'Sem alvo claro, procure a peça com menos casas e dê a ela um lugar melhor.',
    peso: 1,
    vale: (e, p, cor) => e.porDesenvolver.length <= 1 && piorPeca(p, cor) !== null,
    passos: () => [
      {
        texto: 'Levar a peça mais presa para uma casa com mais espaço',
        feito: (p, cor) => piorPeca(p, cor) === null,
        lances: lances(
          (m, p, cor) =>
            m.de === piorPeca(p, cor) &&
            !m.captura &&
            atividade(m.depois, m.para) > atividade(p, m.de),
        ),
      },
    ],
  },
];

function distancia(a: number, b: number): number {
  return Math.max(Math.abs((a % 8) - (b % 8)), Math.abs((a >> 3) - (b >> 3)));
}
/** Conta coluna e fileira: de g1, tanto f1 quanto g2 aproximam. */
const passosAoCentro = (x: number) =>
  Math.min(
    ...[27, 28, 35, 36].map((y) => Math.abs((x % 8) - (y % 8)) + Math.abs((x >> 3) - (y >> 3))),
  );
const aoCentro = (x: number) => Math.min(...[27, 28, 35, 36].map((centro) => distancia(x, centro)));

export const planoPorId = (id: string) => PLANOS.find((p) => p.id === id) ?? null;

/** O primeiro passo que ainda falta, ou nulo com o plano concluído. */
export function proximoPasso(plano: Plano, posicao: Chess, cor: Color) {
  const passos = plano.passos(cor);
  const indice = passos.findIndex((p) => !p.feito(posicao, cor));
  const passo = passos[indice];
  return passo ? { passo, indice, total: passos.length } : null;
}

export type Candidato = { plano: Plano; lances: string[] };

/** Planos que combinam com a posição e têm algum lance para o próximo passo. */
export function planosPossiveis(posicao: Chess, cor: Color): Candidato[] {
  const e = lerEstrutura(posicao, cor);
  return PLANOS.filter((plano) => plano.vale(e, posicao, cor))
    .map((plano) => ({
      plano,
      lances: proximoPasso(plano, posicao, cor)?.passo.lances(posicao, cor) ?? [],
    }))
    .filter((x) => x.lances.length > 0)
    .sort((a, b) => b.plano.peso - a.plano.peso);
}

export type Parada = 'concluido' | 'mudou';

/** Por que um plano deixou de valer, ou nulo se continua. */
export function paradaDoPlano(plano: Plano, posicao: Chess, cor: Color): Parada | null {
  if (!proximoPasso(plano, posicao, cor)) return 'concluido';
  return plano.vale(lerEstrutura(posicao, cor), posicao, cor) ? null : 'mudou';
}

/** O jogo mudou de caráter: hora de rever o plano. */
export function houveVirada(antes: Chess, depois: Chess, cor: Color): boolean {
  const [a, d] = [lerEstrutura(antes, cor), lerEstrutura(depois, cor)];
  return (
    a.fase !== d.fase ||
    a.carlsbad !== d.carlsbad ||
    a.peaoIsoladoD !== d.peaoIsoladoD ||
    (a.porDesenvolver.length > 1 && d.porDesenvolver.length <= 1) ||
    antes.board.queen.size() !== depois.board.queen.size() ||
    Math.abs(saldo(antes, cor) - saldo(depois, cor)) >= 2
  );
}
