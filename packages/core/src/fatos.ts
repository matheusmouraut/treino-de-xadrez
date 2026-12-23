import { attacks, between, ray } from 'chessops/attacks';
import { type Chess, castlingSide, normalizeMove } from 'chessops/chess';
import type { SquareSet } from 'chessops/squareSet';
import { type Color, isNormal, type NormalMove, type Role, type SquareName } from 'chessops/types';
import { makeSquare, opposite, parseUci, squareRank } from 'chessops/util';

/**
 * Fatos que o código consegue provar olhando a posição. O professor só fala do que está aqui:
 * toda casa e toda peça citadas em um comentário saem de um destes registros.
 */
export type PecaEm = { casa: SquareName; peca: Role; cor: Color };
export type Fato =
  | { tipo: 'mate'; em: number; ultimaFileira: boolean }
  /** Peça tomada sem compensação, por estar sem defesa ou mal defendida. */
  | { tipo: 'peca-solta'; alvo: PecaEm; quem: PecaEm }
  | { tipo: 'garfo'; quem: PecaEm; alvos: PecaEm[] }
  /** `alvo` não pode sair sem expor `atras`. */
  | { tipo: 'cravada'; quem: PecaEm; alvo: PecaEm; atras: PecaEm }
  /** `alvo` precisa sair e deixa `atras` para trás. */
  | { tipo: 'espeto'; quem: PecaEm; alvo: PecaEm; atras: PecaEm }
  /** `abre` sai da frente e `quem` passa a atacar `alvo`. */
  | { tipo: 'descoberto'; quem: PecaEm; abre: PecaEm; alvo: PecaEm }
  | { tipo: 'presa'; alvo: PecaEm }
  | { tipo: 'promocao'; casa: SquareName }
  /** A linha ganha material sem um golpe com nome. Em pontos: peão 1, cavalo e bispo 3. */
  | { tipo: 'material'; pontos: number };

export type TipoDeFato = Fato['tipo'];
export type FatoNaLinha = { fato: Fato; /** Meio-lance da linha em que acontece. */ em: number };

export const VALOR_DA_PECA: Record<Role, number> = {
  pawn: 1,
  knight: 3,
  bishop: 3,
  rook: 5,
  queen: 9,
  king: 100,
};
const valor = (peca: Role) => VALOR_DA_PECA[peca];
const DE_LINHA = new Set<Role>(['bishop', 'rook', 'queen']);

export function pecaEm(posicao: Chess, casa: number): PecaEm {
  const p = posicao.board.get(casa);
  if (!p) throw new Error(`Casa vazia: ${makeSquare(casa)}`);
  return { casa: makeSquare(casa), peca: p.role, cor: p.color };
}

/** Casas que a peça de `casa` ataca ou defende. */
export const alcance = (posicao: Chess, casa: number): SquareSet => {
  const peca = posicao.board.get(casa);
  if (!peca) throw new Error(`Casa vazia: ${makeSquare(casa)}`);
  return attacks(peca, casa, posicao.board.occupied);
};

/** Lê o UCI para o formato interno. O roque vira rei toma torre. */
export function lerUci(posicao: Chess, uci: string): NormalMove {
  const lido = parseUci(uci);
  const lance = lido && normalizeMove(posicao, lido);
  if (!lance || !isNormal(lance) || !posicao.isLegal(lance))
    throw new Error(`Lance ilegal: ${uci}`);
  return lance;
}

const depoisDe = (posicao: Chess, lance: NormalMove): Chess => {
  const nova = posicao.clone();
  nova.play(lance);
  return nova;
};

/** A mesma posição com a vez de `cor`. Nula se isso deixaria um rei para ser tomado. */
export function comVezDe(posicao: Chess, cor: Color): Chess | null {
  if (posicao.turn === cor) return posicao;
  if (posicao.isCheck()) return null;
  const nova = posicao.clone();
  nova.turn = cor;
  nova.epSquare = undefined;
  return nova;
}

/** Quanto quem tem a vez ganha tomando em `casa`, com trocas até o fim. Zero se não compensa. */
export function ganhoEm(posicao: Chess, casa: number): number {
  const alvo = posicao.board.get(casa);
  if (!alvo || alvo.color === posicao.turn) return 0;
  let melhor: NormalMove | undefined;
  let menor = Infinity;
  for (const [de, destinos] of posicao.allDests()) {
    const peca = posicao.board.getRole(de);
    if (peca && destinos.has(casa) && valor(peca) < menor) {
      menor = valor(peca);
      const ultima = squareRank(casa) === 0 || squareRank(casa) === 7;
      melhor = {
        from: de,
        to: casa,
        ...(peca === 'pawn' && ultima && { promotion: 'queen' as const }),
      };
    }
  }
  if (!melhor) return 0;
  const promove = melhor.promotion ? valor('queen') - 1 : 0;
  return Math.max(0, valor(alvo.role) + promove - ganhoEm(depoisDe(posicao, melhor), casa));
}

/** Peças de `cor` que o adversário ganharia tomando agora. Peão fica de fora. */
export function pecasSoltas(posicao: Chess, cor: Color): PecaEm[] {
  const vez = comVezDe(posicao, opposite(cor));
  if (!vez) return [];
  return [...posicao.board[cor]]
    .filter((casa) => !posicao.board.pawn.has(casa) && !posicao.board.king.has(casa))
    .filter((casa) => ganhoEm(vez, casa) >= 2)
    .map((casa) => pecaEm(posicao, casa));
}

const material = (posicao: Chess, cor: Color) =>
  [...posicao.board[cor]].reduce((soma, casa) => {
    const peca = posicao.board.getRole(casa) as Role;
    return soma + (peca === 'king' ? 0 : valor(peca));
  }, 0);

/** Diferença de material vista por `cor`. */
export const saldo = (posicao: Chess, cor: Color) =>
  material(posicao, cor) - material(posicao, opposite(cor));

/** Vale a pena atacar: rei, peça mais valiosa ou peça que pode ser ganha. */
function ameaca(posicao: Chess, atacante: number, alvo: number): boolean {
  const quem = posicao.board.getRole(atacante) as Role;
  const vitima = posicao.board.getRole(alvo) as Role;
  if (vitima === 'king' || valor(vitima) > valor(quem)) return true;
  if (vitima === 'pawn') return false;
  const cor = posicao.board.getColor(alvo) as Color;
  const defendida = [...posicao.board[cor]].some(
    (casa) => casa !== alvo && alcance(posicao, casa).has(alvo),
  );
  return !defendida;
}

function garfo(depois: Chess, casa: number): Fato | null {
  const quem = pecaEm(depois, casa);
  if (quem.peca === 'king') return null;
  // Se o adversário pode tomar a peça que ataca, não há garfo.
  if (ganhoEm(depois, casa) > 0) return null;
  const alvos = [...alcance(depois, casa).intersect(depois.board[depois.turn])].filter((alvo) =>
    ameaca(depois, casa, alvo),
  );
  if (alvos.length < 2) return null;
  return { tipo: 'garfo', quem, alvos: alvos.map((alvo) => pecaEm(depois, alvo)) };
}

/** Duas peças adversárias na mesma linha de uma peça de longo alcance de `cor`. */
function alinhamentos(posicao: Chess, cor: Color) {
  const achados: { quem: number; frente: number; atras: number }[] = [];
  const { board } = posicao;
  for (const quem of board[cor]) {
    const peca = board.getRole(quem) as Role;
    if (!DE_LINHA.has(peca)) continue;
    for (const frente of alcance(posicao, quem).intersect(board[opposite(cor)])) {
      const raioX = attacks({ role: peca, color: cor }, quem, board.occupied.without(frente));
      for (const atras of raioX.intersect(board[opposite(cor)])) {
        if (atras !== frente && ray(quem, frente).has(atras) && between(quem, atras).has(frente)) {
          achados.push({ quem, frente, atras });
        }
      }
    }
  }
  return achados;
}

export function cravadas(posicao: Chess, cor: Color): Extract<Fato, { tipo: 'cravada' }>[] {
  return alinhamentos(posicao, cor)
    .filter(({ quem, frente, atras }) => {
      const [q, f, a] = [quem, frente, atras].map((c) =>
        valor(posicao.board.getRole(c) as Role),
      ) as [number, number, number];
      // Peão cravado contra peça menor não diz nada a quem está aprendendo.
      return a > f && (a === 100 || (a > q && f > 1));
    })
    .map(({ quem, frente, atras }) => ({
      tipo: 'cravada',
      quem: pecaEm(posicao, quem),
      alvo: pecaEm(posicao, frente),
      atras: pecaEm(posicao, atras),
    }));
}

function descoberto(
  antes: Chess,
  depois: Chess,
  lance: NormalMove,
  seguintes: readonly NormalMove[],
): Fato | null {
  if (castlingSide(antes, lance)) return null;
  const cor = antes.turn;
  for (const quem of depois.board[cor]) {
    if (quem === lance.to || !DE_LINHA.has(depois.board.getRole(quem) as Role)) continue;
    const antesVia = alcance(antes, quem);
    for (const alvo of alcance(depois, quem).intersect(depois.board[opposite(cor)])) {
      if (antesVia.has(alvo) || !between(quem, alvo).has(lance.from)) continue;
      const toma = seguintes.some((l, k) => k % 2 === 1 && l.from === quem && l.to === alvo);
      if (alvo === lance.to || (!toma && !ameaca(depois, quem, alvo))) continue;
      return {
        tipo: 'descoberto',
        quem: pecaEm(depois, quem),
        abre: pecaEm(depois, lance.to),
        alvo: pecaEm(depois, alvo),
      };
    }
  }
  return null;
}

/** Peça atacada que perde material em qualquer casa para onde fugir. */
function presa(depois: Chess): Fato | null {
  if (depois.isCheck()) return null;
  const dono = depois.turn;
  const rival = comVezDe(depois, opposite(dono));
  if (!rival) return null;
  for (const casa of depois.board[dono]) {
    const peca = depois.board.getRole(casa) as Role;
    if (peca === 'pawn' || peca === 'king' || ganhoEm(rival, casa) < 2) continue;
    const fugas = [...depois.dests(casa)];
    const escapa = fugas.some((para) => {
      const tomada = depois.board.getRole(para);
      const nova = depoisDe(depois, { from: casa, to: para });
      return ganhoEm(nova, para) - (tomada ? valor(tomada) : 0) < 2;
    });
    if (!escapa) return { tipo: 'presa', alvo: pecaEm(depois, casa) };
  }
  return null;
}

/**
 * Fatos de uma linha jogada por quem tem a vez. A linha precisa ser legal, e em geral vem do motor.
 * Só entram os fatos que explicam o que a linha ganha.
 */
export function fatosDaLinha(inicio: Chess, ucis: readonly string[]): FatoNaLinha[] {
  const cor = inicio.turn;
  const posicoes = [inicio];
  const lances = ucis.map((uci) => {
    const atual = posicoes.at(-1) as Chess;
    const lance = lerUci(atual, uci);
    posicoes.push(depoisDe(atual, lance));
    return lance;
  });
  const fim = posicoes.at(-1) as Chess;
  const achados: FatoNaLinha[] = [];
  const mate = fim.isCheckmate() && fim.turn !== cor;
  if (mate) {
    const rei = fim.board.kingOf(fim.turn) as number;
    const fileira = fim.turn === 'white' ? 0 : 7;
    const ultimo = lances.at(-1) as NormalMove;
    const peca = fim.board.getRole(ultimo.to);
    const frente = fim.turn === 'white' ? 1 : -1;
    // Todas as casas à frente do rei estão ocupadas por peças dele.
    const tampado = [-1, 0, 1].every((d) => {
      const casa = rei + frente * 8 + d;
      return Math.abs((casa % 8) - (rei % 8)) > 1 || fim.board[fim.turn].has(casa);
    });
    achados.push({
      em: lances.length - 1,
      fato: {
        tipo: 'mate',
        em: Math.ceil(lances.length / 2),
        ultimaFileira:
          squareRank(rei) === fileira &&
          squareRank(ultimo.to) === fileira &&
          (peca === 'rook' || peca === 'queen') &&
          tampado,
      },
    });
  }
  const saldoInicial = saldo(inicio, cor);
  // O saldo só vale depois da resposta: tomar e ser tomado é troca.
  const ganhou =
    saldo(fim, cor) - ganhoEm(fim, (lances.at(-1) as NormalMove)?.to ?? 0) - saldoInicial;

  for (let i = 0; i < lances.length; i += 2) {
    const lance = lances[i] as NormalMove;
    const antes = posicoes[i] as Chess;
    const depois = posicoes[i + 1] as Chess;
    // No roque o destino interno é a casa da torre, e o lance não ataca nada de novo por si.
    if (castlingSide(antes, lance)) continue;
    const anotar = (fato: Fato | null) => fato && achados.push({ fato, em: i });
    const tomada = antes.board.get(lance.to);
    if (tomada && tomada.color !== cor && i === 0) {
      const lucro = ganhoEm(antes, lance.to);
      const custo = valor(tomada.role) - ganhoEm(depois, lance.to);
      if (tomada.role !== 'pawn' && lucro >= 2 && custo >= 2) {
        anotar({
          tipo: 'peca-solta',
          alvo: pecaEm(antes, lance.to),
          quem: pecaEm(antes, lance.from),
        });
      }
    }
    if (lance.promotion) anotar({ tipo: 'promocao', casa: makeSquare(lance.to) });
    const segue = i + 2 < lances.length;
    if (segue && (ganhou > 0 || mate)) {
      anotar(garfo(depois, lance.to));
      anotar(presa(depois));
    }
    if ((segue && ganhou > 0) || mate || lances.length === 1) {
      anotar(descoberto(antes, depois, lance, lances.slice(i + 1)));
    }
    // Espeto: a peça da frente saiu e a mesma peça de linha tomou a de trás.
    const anterior = lances[i - 2];
    const resposta = lances[i - 1];
    if (anterior && resposta && tomada && anterior.to === lance.from) {
      const base = posicoes[i - 1] as Chess;
      const par = alinhamentos(base, cor).find(
        (a) => a.quem === lance.from && a.frente === resposta.from && a.atras === lance.to,
      );
      const frente = par && valor(base.board.getRole(par.frente) as Role);
      if (par && frente && frente >= valor(base.board.getRole(par.atras) as Role)) {
        achados.push({
          em: i - 2,
          fato: {
            tipo: 'espeto',
            quem: pecaEm(base, par.quem),
            alvo: pecaEm(base, par.frente),
            atras: pecaEm(base, par.atras),
          },
        });
      }
    }
  }
  anotarCravadas(posicoes, lances, cor, achados, ganhou > 0 || mate);
  return achados.sort((a, b) => a.em - b.em);
}

/** A cravada conta quando decide a linha: a peça cravada é tomada ou não consegue retomar. */
function anotarCravadas(
  posicoes: Chess[],
  lances: NormalMove[],
  cor: Color,
  achados: FatoNaLinha[],
  valeu: boolean,
) {
  if (!valeu) return;
  for (let i = 0; i < lances.length; i += 2) {
    const antes = posicoes[i] as Chess;
    const depois = posicoes[i + 1] as Chess;
    const lance = lances[i] as NormalMove;
    if (castlingSide(antes, lance)) continue;
    const usada = cravadas(depois, cor).find(({ alvo, atras, quem }) => {
      const casa = [...depois.board[opposite(cor)]].find((c) => makeSquare(c) === alvo.casa);
      if (casa === undefined) return false;
      if (quem.casa === makeSquare(lance.to) && atras.peca === 'king') {
        // O próprio lance crava uma peça que vale tanto quanto a que crava, ou que já se perde.
        const vez = comVezDe(depois, cor);
        const perde = i === lances.length - 1 && !!vez && ganhoEm(vez, casa) > 0;
        if (valor(alvo.peca) >= valor(quem.peca) || perde) return true;
      }
      const naoRetoma = atras.peca === 'king' && alcance(depois, casa).has(lance.to);
      const legal = depois.dests(casa).has(lance.to);
      const tomadaDepois = lances.slice(i + 1).some((l, k) => k % 2 === 1 && l.to === casa);
      return (naoRetoma && !legal) || tomadaDepois;
    });
    if (usada) {
      achados.push({ fato: usada, em: i });
      return;
    }
    // Tomar a peça que já estava cravada.
    const cravada = cravadas(antes, cor).find((c) => c.alvo.casa === makeSquare(lance.to));
    if (cravada && cravada.quem.casa !== makeSquare(lance.from)) {
      achados.push({ fato: cravada, em: i });
      return;
    }
  }
}
