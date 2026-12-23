import type { Chess } from 'chessops/chess';
import { castlingSide } from 'chessops/chess';
import { SquareSet } from 'chessops/squareSet';

import { makeSquare, opposite, parseSquare, squareFile } from 'chessops/util';
import type { Classe, LanceAnalisado } from './analise.ts';
import { ehRetomada } from './analise.ts';
import {
  chamar,
  comArtigo,
  comentarLance,
  descrever,
  descreverFeito,
  fatoPrincipal,
  type Habito,
  HABITOS,
  inicial,
  linhaEmPortugues,
  lista,
  nomeDaPeca,
} from './comentario.ts';
import { casasIniciais, ehPassado, fileiraDe, lerEstrutura } from './estrutura.ts';
import { alcance, comVezDe, ganhoEm, lerUci, pecaEm, saldo, VALOR_DA_PECA } from './fatos.ts';
import { explicarMate } from './narrar.ts';
import type { Partida } from './partida.ts';

/** O que um lance faz na posição, sem depender de o motor dizer. Cada frase é um fato conferido. */
export type Ideia = {
  id: string;
  /** Começa por verbo e em minúscula: "desenvolve o cavalo". */
  texto: string;
  /** Casas que mostram a ideia no tabuleiro. */
  casas: string[];
  peso: number;
  /** O princípio por trás de uma ideia ruim. */
  regra?: string;
};

const CENTRO = ['d4', 'e4', 'd5', 'e5'].map((c) => parseSquare(c as 'd4'));
const COLUNA = 'abcdefgh';
const plural = (n: number, um: string, varios: string) => (n === 1 ? `1 ${um}` : `${n} ${varios}`);
const casasEmTexto = (casas: number[]) =>
  casas.length === 1
    ? `a casa ${makeSquare(casas[0] as number)}`
    : `as casas ${lista(casas.map(makeSquare))}`;

/** Peças de `cor`, com peões, que o adversário ganharia tomando agora. */
function emRisco(posicao: Chess, cor: Chess['turn']): Set<number> {
  const vez = comVezDe(posicao, opposite(cor));
  if (!vez) return new Set();
  return new Set(
    [...posicao.board[cor]].filter((c) => !posicao.board.king.has(c) && ganhoEm(vez, c) > 0),
  );
}

const distanciaDoCentro = (casa: number) =>
  Math.min(
    ...CENTRO.map((c) =>
      Math.max(Math.abs((c % 8) - (casa % 8)), Math.abs((c >> 3) - (casa >> 3))),
    ),
  );

/** As ideias de um lance, da mais importante para a menos. */
export function ideiasDoLance(antes: Partida, uci: string): { boas: Ideia[]; ruins: Ideia[] } {
  const pos = antes.posicao;
  const cor = pos.turn;
  const rival = opposite(cor);
  const lance = lerUci(pos, uci);
  const depois = antes.jogar(uci).posicao;
  const boas: Ideia[] = [];
  const ruins: Ideia[] = [];
  const boa = (id: string, peso: number, texto: string, casas: number[] = []) =>
    boas.push({ id, peso, texto, casas: casas.map(makeSquare) });
  const ruim = (id: string, peso: number, texto: string, regra: string, casas: number[] = []) =>
    ruins.push({ id, peso, texto, regra, casas: casas.map(makeSquare) });
  const pronto = () => ({
    boas: boas.sort((a, b) => b.peso - a.peso),
    ruins: ruins.sort((a, b) => b.peso - a.peso),
  });

  const [e0, e1] = [lerEstrutura(pos, cor), lerEstrutura(depois, cor)];
  const abertura = e0.fase === 'abertura';
  const xeque = depois.isCheck();
  if (castlingSide(pos, lance)) {
    boa('roque', 90, 'põe o rei em segurança e traz a torre para o jogo');
    if (xeque) boa('xeque', 60, 'dá xeque');
    return pronto();
  }

  const { from: de, to: para } = lance;
  const quem = pecaEm(pos, de);
  const { peca } = quem;
  const antesVia = alcance(pos, de);
  const depoisVia = alcance(depois, para);
  const alvo = pos.board.get(para) ? pecaEm(pos, para) : null;
  const custo = ganhoEm(depois, para);
  const seguro = custo === 0;
  const emCasa = e1.porDesenvolver.length;
  const riscoAntes = emRisco(pos, cor);

  if (lance.promotion) boa('promove', 95, `promove o peão a ${nomeDaPeca(lance.promotion)}`);
  if (xeque) boa('xeque', 60, 'dá xeque');
  if (pos.isCheck() && !alvo) {
    boa('sai-do-xeque', 88, peca === 'king' ? 'tira o rei do xeque' : 'bloqueia o xeque');
  }

  if (alvo) {
    const valor = VALOR_DA_PECA[alvo.peca];
    const n = antes.lances.length;
    const troca = custo > 0 && valor === VALOR_DA_PECA[peca] && peca !== 'pawn';
    if (ehRetomada(antes.jogar(uci), n)) {
      const igual = saldo(depois, cor) === 0 ? ' e iguala o material' : '';
      boa('retoma', 85, `retoma ${chamar(alvo)}${igual}`, [para]);
    } else if (seguro && saldo(pos, cor) < 0) {
      boa('recupera', 86, `recupera material: toma ${chamar(alvo)}`, [para]);
    } else if (seguro) boa('ganha', 86, `ganha ${chamar(alvo)}`, [para]);
    else if (troca) boa('troca', 74, `troca ${comArtigo(peca)} pel${chamar(alvo)}`, [para]);
    else boa('toma', 58, `toma ${chamar(alvo)}`, [para]);
    if (troca && saldo(pos, cor) >= 3) {
      boa('simplifica', 73, 'simplifica: com material a mais, cada troca aproxima a vitória');
    }
    if (troca && saldo(pos, cor) <= -3) {
      ruim(
        'troca-atras',
        60,
        'troca peças com material a menos',
        'Quem está atrás no material evita trocas e procura complicar.',
      );
    }
  } else if (riscoAntes.has(de) && seguro) {
    boa('foge', 80, `tira ${chamar(quem)} do ataque`, [para]);
  }

  // Em xeque o adversário quase não tem lances: o risco some por outro motivo.
  if (!xeque && !alvo) {
    const agora = emRisco(depois, cor);
    const salvas = [...riscoAntes].filter((c) => c !== de && !agora.has(c));
    if (salvas.length) {
      boa(
        'defende',
        78,
        `protege ${lista(salvas.slice(0, 2).map((c) => chamar(pecaEm(depois, c))))}`,
        salvas,
      );
    }
  }

  const minhaVez = comVezDe(depois, cor);
  if (minhaVez && seguro) {
    const novos = [...depois.board[rival]].filter(
      (c) =>
        depoisVia.has(c) &&
        !depois.board.king.has(c) &&
        ganhoEm(minhaVez, c) > 0 &&
        ganhoEm(pos, c) === 0,
    );
    if (novos.length) {
      boa(
        'ataca',
        75,
        `ataca ${lista(novos.slice(0, 2).map((c) => chamar(pecaEm(depois, c))))}`,
        novos,
      );
    } else {
      const pressao = [...depoisVia.intersect(depois.board[rival])].find(
        (c) => !depois.board.king.has(c) && !antesVia.has(c),
      );
      if (pressao !== undefined) {
        boa('pressiona', 46, `põe pressão n${chamar(pecaEm(depois, pressao))}`, [pressao]);
      }
    }
  }

  const doCentro = CENTRO.filter((c) => depoisVia.has(c));
  const saiuDeCasa = casasIniciais(cor).some(([c, p]) => c === quem.casa && p === peca);
  if ((peca === 'knight' || peca === 'bishop') && saiuDeCasa && abertura) {
    const f = parseSquare(cor === 'white' ? 'f7' : 'f2');
    const soORei =
      depoisVia.has(f) &&
      depois.board.pieces(rival, 'pawn').has(f) &&
      [...depois.board[rival]]
        .filter((c) => c !== f && alcance(depois, c).has(f))
        .every((c) => depois.board.king.has(c));
    const extra = soORei
      ? ` e mira o peão de ${makeSquare(f)}, que só o rei defende`
      : doCentro.length
        ? ` e controla ${casasEmTexto(doCentro)}`
        : '';
    boa('desenvolve', 70, `desenvolve ${comArtigo(peca)}${extra}`, soORei ? [f] : doCentro);
  }

  if (peca === 'pawn') {
    const coluna = squareFile(para);
    const fileira = fileiraDe(para, cor);
    if (CENTRO.includes(para) && !alvo) boa('centro', 72, 'ocupa o centro com um peão', [para]);
    const livres = [...depois.board[cor]].filter(
      (c) =>
        (depois.board.bishop.has(c) || depois.board.queen.has(c)) &&
        pos.board[cor].has(c) &&
        alcance(pos, c).diff(pos.board[cor]).isEmpty() &&
        alcance(depois, c).diff(depois.board[cor]).nonEmpty(),
    );
    if (livres.length) {
      boa(
        'abre',
        50,
        `abre caminho para ${lista(livres.map((c) => chamar(pecaEm(depois, c))))}`,
        livres,
      );
    }
    const apoiadas = doCentro.filter((c) => fileiraDe(c, cor) === 4);
    if (fileira === 3 && apoiadas.length)
      boa('apoia', 48, `apoia ${casasEmTexto(apoiadas)}`, apoiadas);
    if (!lance.promotion && fileira >= 4 && ehPassado(depois, para, cor)) {
      boa(
        'passado',
        alvo ? 56 : 66,
        `avança o peão passado: ${8 - fileira === 1 ? 'falta 1 casa' : `faltam ${8 - fileira} casas`}`,
        [para],
      );
    }
    const vezDele = comVezDe(pos, rival);
    if (vezDele && fileira >= 3) {
      for (const casa of depoisVia.diff(depois.board.occupied)) {
        const visita = [...pos.board[rival]].find(
          (c) =>
            c !== para &&
            (pos.board.knight.has(c) || pos.board.bishop.has(c)) &&
            vezDele.dests(c).has(casa),
        );
        if (visita === undefined) continue;
        boa('impede', 44, `tira a casa ${makeSquare(casa)} d${chamar(pecaEm(pos, visita))}`, [
          casa,
        ]);
        break;
      }
    }
    if (fileira >= 4 && !alvo) {
      const ala = coluna < 3 ? 'na ala da dama' : coluna > 4 ? 'na ala do rei' : 'no centro';
      boa('espaco', 25, `ganha espaço ${ala}`);
    }
  }

  if (peca === 'rook' && squareFile(de) !== squareFile(para)) {
    const c = squareFile(para);
    if (e1.abertas.includes(c)) boa('coluna', 65, `ocupa a coluna ${COLUNA[c]}, que está aberta`);
    else if (e1.semiabertas.includes(c)) {
      boa('coluna', 62, `ocupa a coluna ${COLUNA[c]}, sem peão próprio na frente`);
    } else if ([3, 4].includes(c) && ![3, 4].includes(squareFile(de))) {
      boa('coluna', 32, 'traz a torre para o centro');
    }
  }
  const longa = SquareSet.fromSquare(parseSquare('b2'))
    .with(parseSquare('g2'))
    .with(parseSquare('b7'))
    .with(parseSquare('g7'));
  if (peca === 'bishop' && longa.has(para) && fileiraDe(para, cor) === 2) {
    boa('diagonal', 71, 'põe o bispo na diagonal longa', [para]);
  }
  const naBorda = [0, 7].includes(squareFile(para));
  if (peca === 'knight' && !naBorda && [4, 5, 6].includes(fileiraDe(para, cor))) {
    const apoio = [...depois.board.pieces(cor, 'pawn')].some((c) => alcance(depois, c).has(para));
    const expulsa = [...depois.board.pieces(rival, 'pawn')].some(
      (c) =>
        Math.abs(squareFile(c) - squareFile(para)) === 1 &&
        fileiraDe(c, cor) > fileiraDe(para, cor),
    );
    if (apoio && !expulsa) {
      boa('posto', 68, 'chega a um posto avançado: um peão apoia e nenhum peão rival expulsa', [
        para,
      ]);
    }
  }
  if (peca === 'king') {
    if (e0.fase === 'final' && distanciaDoCentro(para) < distanciaDoCentro(de)) {
      boa('rei-ativo', 64, 'leva o rei para perto do centro: no final ele é peça de luta');
    }
  }
  if (e0.podeRocar && e1.podeRocar && peca !== 'king') {
    const livre = (p: Chess) =>
      (['a', 'h'] as const).some(
        (lado) =>
          p.castles.rook[cor][lado] !== undefined &&
          p.castles.path[cor][lado].intersect(p.board.occupied).isEmpty(),
      );
    if (!livre(pos) && livre(depois)) boa('libera-roque', 52, 'libera o caminho do roque');
  }
  if (peca !== 'pawn' && peca !== 'king') {
    const [a, d] = [antesVia.diff(pos.board[cor]).size(), depoisVia.diff(depois.board[cor]).size()];
    const nome = comArtigo(peca);
    if (d - a >= 2)
      boa('ativa', 30, `ativa ${nome}: de ${a} para ${plural(d, 'casa', 'casas')} de alcance`);
    if (a - d >= (peca === 'queen' ? 5 : 3)) {
      ruim(
        'passiva',
        30,
        `deixa ${nome} mais presa: de ${a} para ${plural(d, 'casa', 'casas')} de alcance`.replace(
          /(o (?:cavalo|bispo)) mais presa/,
          '$1 mais preso',
        ),
        'Peça boa é a que alcança muitas casas úteis.',
      );
    }
    if (peca === 'knight' && naBorda && !alvo) {
      ruim(
        'borda',
        45,
        `leva o cavalo para a borda, de onde alcança só ${plural(alcance(depois, para).size(), 'casa', 'casas')}`,
        'Cavalo rende no centro, onde alcança até oito casas.',
        [para],
      );
    }
  }

  // O que o lance estraga.
  if (e0.podeRocar && !e1.podeRocar && !pos.isCheck() && e0.fase !== 'final') {
    ruim('perde-roque', 80, 'perde o direito ao roque', 'Roque cedo: rei no centro é alvo.');
  }
  if (abertura && peca === 'queen' && emCasa >= 3 && !alvo) {
    ruim(
      'dama-cedo',
      70,
      `tira a dama cedo, com ${plural(emCasa, 'peça', 'peças')} ainda em casa`,
      'Cavalos e bispos saem antes da dama, que pode ser atacada e perder tempo.',
      [para],
    );
  }
  const jaMoveu = antes.lances.some((l) => l.cor === cor && l.uci.slice(2, 4) === quem.casa);
  if (abertura && jaMoveu && !alvo && peca !== 'pawn' && emCasa >= 2 && !riscoAntes.has(de)) {
    ruim(
      'de-novo',
      65,
      `move ${comArtigo(peca)} de novo, com ${plural(emCasa, 'peça', 'peças')} ainda em casa`,
      'Na abertura, cada lance traz uma peça nova para o jogo.',
    );
  }
  if (peca === 'pawn') {
    const rei = pos.board.kingOf(cor) as number;
    const lado = squareFile(rei) > 4 ? [5, 6, 7] : squareFile(rei) < 3 ? [0, 1, 2] : [];
    const rocado =
      e0.fase !== 'final' && fileiraDe(rei, cor) === 1 && lado.includes(squareFile(de));
    if (rocado && Math.abs(squareFile(de) - squareFile(rei)) <= 1 && fileiraDe(de, cor) <= 3) {
      ruim(
        'escudo',
        55,
        'mexe em um peão que protege o rei',
        'Peão não volta: cada avanço na frente do rei deixa casas fracas.',
        [para],
      );
    }
  }
  const novos = (a: string[], b: string[]) => b.filter((c) => !a.includes(c));
  const isolado = novos(e0.isolados, e1.isolados).filter((c) => c !== makeSquare(para) || alvo)[0];
  if (isolado) {
    ruim(
      'isola',
      50,
      `deixa o peão de ${isolado} isolado`,
      'Peão isolado não tem outro peão para defender: vira alvo.',
      [parseSquare(isolado as 'a1')],
    );
  }
  if (e1.dobrados.length > e0.dobrados.length && peca === 'pawn') {
    ruim(
      'dobra',
      48,
      `deixa peões dobrados na coluna ${COLUNA[squareFile(para)]}`,
      'Peões dobrados não se defendem um ao outro.',
      [para],
    );
  }
  return pronto();
}

export type Instrucao = {
  classe: Classe;
  san: string;
  /** Por que o lance é bom ou ruim. Vazio quando não há nada concreto a dizer. */
  porque: string;
  casas: string[];
  /** O princípio que evita o erro. */
  regra: string | null;
  /** O lance melhor e o motivo, quando havia um. */
  melhor: { uci: string; san: string; porque: string; linha: string[] } | null;
  habito: Habito | null;
  /** O defeito ou hábito apontado, para achar a aula que trata dele. */
  assunto: string | null;
};

const juntar = (ideias: readonly Ideia[]) => ideias.map((i) => `${inicial(i.texto)}.`).join(' ');

/** Ideias que se somam, sem dizer a mesma coisa duas vezes. */
function escolher(ideias: readonly Ideia[], quantas: number): Ideia[] {
  const repete: Record<string, string[]> = {
    centro: ['espaco'],
    passado: ['espaco'],
    desenvolve: ['ativa', 'pressiona'],
    diagonal: ['ativa', 'desenvolve'],
    promove: ['passado', 'espaco'],
    coluna: ['ativa'],
    posto: ['ativa'],
    simplifica: ['pressiona'],
    ataca: ['pressiona'],
  };
  const ficam: Ideia[] = [];
  for (const i of ideias) {
    if (ficam.length === quantas) break;
    if (!ficam.some((f) => repete[f.id]?.includes(i.id))) ficam.push(i);
  }
  return ficam;
}

/** O que um lance bom consegue: primeiro o golpe, depois as ideias. */
export function motivoDoLance(
  antes: Partida,
  linha: readonly string[],
  quantas = 2,
): { texto: string; casas: string[] } {
  const uci = linha[0];
  if (!uci) return { texto: '', casas: [] };
  const depois = antes.jogar(uci).posicao;
  if (depois.isCheckmate()) return { texto: explicarMate(depois).texto, casas: [] };
  const { boas } = ideiasDoLance(antes, uci);
  const golpe = fatoPrincipal(antes.posicao, linha);
  if (golpe && golpe.fato.tipo !== 'material' && golpe.fato.tipo !== 'peca-solta') {
    const texto =
      golpe.em === 0 || golpe.fato.tipo === 'mate'
        ? descreverFeito(golpe.fato)
        : `prepara ${descrever(golpe.fato)}`;
    const resto = escolher(
      boas.filter((b) => !['ataca', 'pressiona', 'ativa', 'espaco'].includes(b.id)),
      quantas - 1,
    );
    return { texto: `${inicial(texto)}. ${juntar(resto)}`.trim(), casas: [] };
  }
  const ideias = escolher(boas, quantas);
  return { texto: juntar(ideias), casas: ideias[0]?.casas ?? [] };
}

/** A explicação completa de um lance da partida: classe, motivo, princípio e o que era melhor. */
export function instruir(pedido: {
  /** A partida até antes do lance. */
  antes: Partida;
  lance: LanceAnalisado;
  melhor: readonly string[];
  resposta: readonly string[];
  /** Motivo escrito para o lance de abertura. */
  nota?: string | undefined;
}): Instrucao {
  const { antes, lance, melhor, resposta, nota } = pedido;
  const { classe, uci, perda } = lance;
  const [san = uci] = linhaEmPortugues(antes.posicao, [uci]);
  const comentario = comentarLance({
    antes: antes.posicao,
    lance,
    melhor,
    resposta,
    retoma: ehRetomada(antes.jogar(uci), antes.lances.length),
  });
  const habito = comentario?.habito ?? null;
  const base = { classe, san, habito, assunto: perda > 5 ? habito : null };
  const [topo] = melhor;
  const alternativa =
    perda > 2 && topo && topo !== uci
      ? {
          uci: topo,
          san: linhaEmPortugues(antes.posicao, [topo])[0] ?? topo,
          porque: motivoDoLance(antes, melhor, 1).texto,
          linha: linhaEmPortugues(antes.posicao, melhor.slice(0, 5)),
        }
      : null;
  if (perda <= 5) {
    if (classe === 'teoria' && nota) {
      return { ...base, porque: nota, casas: [], regra: null, melhor: alternativa };
    }
    const { texto, casas } = motivoDoLance(antes, [uci, ...resposta]);
    return { ...base, porque: texto, casas, regra: null, melhor: alternativa };
  }
  if (comentario) {
    return {
      ...base,
      porque: comentario.texto,
      casas: comentario.casas,
      regra: comentario.habito ? HABITOS[comentario.habito].conselho : null,
      melhor: alternativa,
    };
  }
  const [defeito] = ideiasDoLance(antes, uci).ruins;
  return {
    ...base,
    porque: defeito
      ? `${inicial(defeito.texto)}.`
      : 'Não entrega material na hora, mas a posição piora.',
    casas: defeito?.casas ?? [],
    regra: defeito?.regra ?? null,
    assunto: defeito?.id ?? null,
    melhor: alternativa,
  };
}
