import {
  aberturasDeEstudo,
  AULAS,
  DEMONSTRACOES,
  EXEMPLOS_DE_PLANO,
  FINAIS,
  lancesDaDemonstracao,
  PADROES_DE_MATE,
  PARTIDAS,
  type PassoDeTeoria,
  TEORIA,
} from '@xadrez/content';
import {
  type Cor,
  type Exercicio,
  FEN_INICIAL,
  linhaEmPortugues,
  motivoDoLance,
  narrar,
  Partida,
  planoPorId,
  type Quadro,
  TEMAS,
} from '@xadrez/core';
import { attacks } from 'chessops/attacks';
import { makeSquare, parseSquare } from 'chessops/util';
import { notaDaAbertura } from '../revisao/notas.ts';
import { calmas, exemplosDeTema, matesDoPadrao } from '../treino/extras.ts';

export type TipoDeLicao = 'tema' | 'padrao' | 'abertura' | 'final' | 'plano' | 'teoria' | 'partida';
/** Respondida com um lance no tabuleiro. */
export type PerguntaDaLicao = {
  id: string;
  fen: string;
  vez: Cor;
  texto: string;
  aceita: string[];
  dica: string;
  certo: string;
};
export type ExemploDaLicao = {
  id: string;
  nome: string;
  cor: Cor;
  quadros: Quadro[];
  /** Dito no fim do exemplo: para onde ir a partir dali. */
  depois?: string;
  praticar?: string;
  pergunta?: PerguntaDaLicao;
};
export type Licao = {
  nome: string;
  resumo: string;
  exemplos: ExemploDaLicao[];
  blocos: { titulo: string; itens: string[] }[];
  praticar: { nome: string; href: string };
  voltar: { nome: string; href: string };
  /** De onde vieram os dados. */
  fonte?: string;
};

const LADO: Record<Cor, string> = { white: 'as brancas', black: 'as pretas' };

const doExercicio = (e: Exercicio, i: number): ExemploDaLicao => ({
  id: e.id,
  nome: `Exemplo ${i + 1}`,
  cor: e.cor,
  quadros: narrar({
    ...e,
    abertura: `Você joga com ${LADO[e.cor]}. Avance e tente achar o lance antes de ver.`,
  }),
});

/** Os motivos de cada lance de uma linha: a nota escrita ou, sem ela, o que o lance faz. */
export const notasDaLinha = (lances: string[]): (string | undefined)[] => {
  const partida = Partida.deLances(lances);
  return lances.map(
    (uci, i) =>
      notaDaAbertura(partida, i) || motivoDoLance(partida.ate(i), [uci]).texto || undefined,
  );
};

async function deTema(id: string): Promise<Licao | null> {
  const aula = AULAS[id];
  const nome = TEMAS[id];
  if (!aula || !nome) return null;
  return {
    nome,
    resumo: aula.oque,
    exemplos:
      id === 'posicao-calma' ? await exemplosCalmos() : (await exemplosDeTema(id)).map(doExercicio),
    blocos: [
      { titulo: 'Como achar', itens: aula.achar },
      { titulo: 'Cuidado', itens: [aula.cuidado] },
    ],
    praticar: { nome: 'Treinar 10', href: `#/treinar/${id}` },
    voltar: { nome: 'Treinar', href: '#/treinar' },
  };
}

/** Mostra o erro da partida, o que ele permite, e volta para o lance seguro. */
async function exemplosCalmos(): Promise<ExemploDaLicao[]> {
  const todas = (await calmas()).sort((a, b) => a.nivel - b.nivel);
  return [0, 60, 120].flatMap((onde, i) => {
    const e = todas[onde];
    if (!e) return [];
    const errada = narrar({
      fen: e.fen,
      lances: [e.erro, e.golpe],
      cor: e.cor,
      abertura: `Você joga com ${LADO[e.cor]}. Não há golpe aqui. O que você jogaria?`,
      notas: [
        'Foi o que jogaram na partida. Parece natural.',
        'E este é o problema: agora o adversário tem um golpe.',
      ],
    });
    const certa = narrar({
      fen: e.fen,
      lances: e.lances,
      cor: e.cor,
      abertura: '',
      notas: [
        'De volta ao começo. O motor prefere este lance: melhora a posição e não permite o golpe.',
      ],
    });
    return [
      { id: e.id, nome: `Exemplo ${i + 1}`, cor: e.cor, quadros: [...errada, ...certa.slice(1)] },
    ];
  });
}

async function dePadrao(id: string): Promise<Licao | null> {
  const padrao = PADROES_DE_MATE.find((p) => p.id === id);
  if (!padrao) return null;
  const mates = await matesDoPadrao(id);
  return {
    nome: `Mate: ${padrao.nome}`,
    resumo: padrao.ideia,
    exemplos: [0, 3, 6].flatMap((n, i) => (mates[n] ? [doExercicio(mates[n], i)] : [])),
    blocos: [
      { titulo: 'Quando procurar', itens: [padrao.quando] },
      {
        titulo: 'As marcas no fim',
        itens: [
          'Círculo escuro: casa ocupada por peça do próprio rei.',
          'Círculo vermelho: casa coberta pelo ataque.',
        ],
      },
    ],
    praticar: { nome: 'Treinar 10', href: `#/treinar/padrao-${id}` },
    voltar: { nome: 'Padrões de mate', href: '#/treinar/mates' },
  };
}

function deAbertura(id: string): Licao | null {
  const a = aberturasDeEstudo().find((x) => x.id === id);
  if (!a) return null;
  return {
    nome: a.nome,
    resumo: a.ideia,
    exemplos: a.linhas.map((l) => ({
      id: l.id,
      nome: l.nome,
      cor: a.cor,
      quadros: narrar({
        fen: FEN_INICIAL,
        lances: l.lances,
        cor: a.cor,
        abertura: a.ideia,
        notas: notasDaLinha(l.lances),
      }),
      depois: l.plano,
      praticar: `#/estudar/linha/${l.id}`,
    })),
    blocos: [],
    praticar: { nome: 'Praticar esta linha', href: '' },
    voltar: { nome: 'Aberturas', href: '#/estudar/aberturas' },
  };
}

function deFinal(id: string): Licao | null {
  const f = FINAIS.find((x) => x.id === id);
  const d = DEMONSTRACOES[id];
  if (!f || !d) return null;
  const lances = lancesDaDemonstracao(f.fen, d);
  return {
    nome: f.nome,
    resumo:
      f.meta === 'vencer'
        ? `Aqui ${LADO[f.cor]} ganham. Veja como.`
        : `Aqui ${LADO[f.cor]} seguram o empate. Veja como.`,
    exemplos: [
      {
        id: f.id,
        nome: 'Demonstração',
        cor: f.cor,
        quadros: narrar({
          fen: f.fen,
          lances,
          cor: f.cor,
          abertura:
            f.meta === 'vencer'
              ? `Aqui ${LADO[f.cor]} ganham. Avance para ver como.`
              : `Aqui ${LADO[f.cor]} seguram o empate. Avance para ver como.`,
          notas: lances.map((_, i) => d.notas[i]),
        }),
      },
    ],
    blocos: [{ titulo: 'O que guardar', itens: f.ideia }],
    praticar: { nome: 'Praticar contra o Stockfish', href: `#/estudar/final/${id}` },
    voltar: { nome: 'Finais', href: '#/estudar/finais' },
  };
}

function dePlano(id: string): Licao | null {
  const plano = planoPorId(id);
  const e = EXEMPLOS_DE_PLANO[id];
  if (!plano || !e) return null;
  const inicio = e.inicio.startsWith('FEN ')
    ? Partida.nova(e.inicio.slice(4))
    : e.inicio.split(' ').reduce((p, san) => p.jogarSan(san), Partida.nova());
  const fim = e.lances.split(' ').reduce((p, san) => p.jogarSan(san), Partida.nova(inicio.fen));
  return {
    nome: plano.nome,
    resumo: plano.ideia,
    exemplos: [
      {
        id,
        nome: 'Exemplo',
        cor: e.cor,
        quadros: narrar({
          fen: inicio.fen,
          lances: fim.ucis,
          cor: e.cor,
          abertura: plano.ideia,
          notas: e.notas,
        }),
        depois: e.fim,
      },
    ],
    blocos: [
      { titulo: 'Quando usar', itens: [e.quando] },
      { titulo: 'Os passos', itens: plano.passos(e.cor).map((p) => `${p.texto}.`) },
    ],
    praticar: { nome: 'Jogar com o professor', href: '#/jogar' },
    voltar: { nome: 'Meio-jogo', href: '#/estudar/meio-jogo' },
  };
}

/** Casas a que a peça vai ou que ela ataca, menos as ocupadas pelo próprio lado. */
function alcanceDe(partida: Partida, casa: string): string[] {
  const { board } = partida.posicao;
  const n = parseSquare(casa as 'a1') as number | undefined;
  const peca = n === undefined ? undefined : board.get(n);
  if (n === undefined || !peca) return [];
  return [...attacks(peca, n, board.occupied).diff(board[peca.color])].map(makeSquare);
}

function deTeoria(id: string): Licao | null {
  const qual = TEORIA.findIndex((a) => a.id === id);
  const aula = TEORIA[qual];
  if (!aula) return null;
  const palavras = (t: string | undefined) => t?.split(' ') ?? [];
  let partida = Partida.nova(aula.passos[0]?.fen);
  const quadros = aula.passos.map((passo: PassoDeTeoria): Quadro => {
    if (passo.fen) partida = Partida.nova(passo.fen);
    const antes = partida.posicao;
    if (passo.lance) partida = partida.jogarSan(passo.lance);
    const uci = passo.lance ? partida.ucis.at(-1) : undefined;
    const casas = [
      ...palavras(passo.marcas),
      ...(passo.alcance ? alcanceDe(partida, passo.alcance) : []),
    ];
    return {
      fen: partida.fen,
      vez: partida.vez,
      xeque: partida.posicao.isCheck(),
      ...(uci && { uci, san: linhaEmPortugues(antes, [uci])[0] ?? uci }),
      texto: passo.texto,
      marcas: casas.map((casa) => ({ casa, tom: 'foco' })),
      setas: palavras(passo.setas),
    };
  });
  const { pergunta } = aula;
  const daPergunta = pergunta.fen ? Partida.nova(pergunta.fen) : partida;
  const seguinte = TEORIA[qual + 1];
  return {
    nome: aula.nome,
    resumo: aula.resumo,
    exemplos: [
      {
        id,
        nome: 'Aula',
        cor: aula.cor,
        quadros,
        pergunta: {
          id,
          fen: daPergunta.fen,
          vez: daPergunta.vez,
          texto: pergunta.texto,
          aceita: pergunta.aceita.flatMap((san) => daPergunta.jogarSan(san).ucis.slice(-1)),
          dica: pergunta.dica,
          certo: pergunta.certo,
        },
      },
    ],
    blocos: [{ titulo: 'O que guardar', itens: aula.guardar }],
    praticar: seguinte
      ? { nome: 'Próxima aula', href: `#/licao/teoria/${seguinte.id}` }
      : { nome: 'Jogar com o professor', href: '#/jogar' },
    voltar: { nome: 'Teoria', href: '#/estudar/teoria' },
  };
}

export const idDoMomento = (partida: string, n: number) => `partida-${partida}-${n + 1}`;

/** A partida em partes. Cada parte para no momento em que a pessoa procura o lance. */
export function dePartida(id: string): Licao | null {
  const qual = PARTIDAS.findIndex((p) => p.id === id);
  const jogo = PARTIDAS[qual];
  if (!jogo) return null;
  const inteira = jogo.lances.split(' ').reduce((p, san) => p.jogarSan(san), Partida.nova());
  const { ucis } = inteira;
  const escritas = notasDaLinha(ucis).map((nota, i) => jogo.notas[i] ?? nota);
  const partes = [...jogo.momentos, null];
  const seguinte = PARTIDAS[(qual + 1) % PARTIDAS.length] as (typeof PARTIDAS)[number];
  return {
    nome: jogo.nome,
    resumo: `${jogo.brancas} contra ${jogo.pretas}. ${jogo.quando}.`,
    exemplos: partes.map((momento, n) => {
      // A parte seguinte começa com o lance procurado já no tabuleiro.
      const de = n ? (jogo.momentos[n - 1]?.em ?? 0) + 1 : 0;
      const ate = momento?.em ?? ucis.length;
      const antes = inteira.ate(ate);
      const quadros = narrar({
        fen: inteira.ate(de).fen,
        lances: ucis.slice(de, ate),
        cor: jogo.cor,
        abertura: n ? 'A partida segue daqui.' : jogo.resumo,
        notas: escritas.slice(de, ate),
      });
      return {
        id: `${id}-${n}`,
        nome: `Parte ${n + 1}`,
        cor: jogo.cor,
        quadros,
        ...(momento
          ? {
              pergunta: {
                id: idDoMomento(id, n),
                fen: antes.fen,
                vez: antes.vez,
                texto: momento.texto,
                aceita: ucis.slice(ate, ate + 1),
                dica: momento.dica,
                certo: momento.certo,
              },
            }
          : { depois: jogo.fim }),
      };
    }),
    blocos: [{ titulo: 'O que guardar', itens: jogo.guardar }],
    praticar: { nome: 'Próxima partida', href: `#/licao/partida/${seguinte.id}` },
    voltar: { nome: 'Meio-jogo', href: '#/estudar/meio-jogo' },
    fonte: jogo.fonte,
  };
}

export async function montarLicao(tipo: TipoDeLicao, id: string): Promise<Licao | null> {
  if (tipo === 'tema') return deTema(id);
  if (tipo === 'padrao') return dePadrao(id);
  if (tipo === 'abertura') return deAbertura(id);
  if (tipo === 'teoria') return deTeoria(id);
  if (tipo === 'partida') return dePartida(id);
  return tipo === 'final' ? deFinal(id) : dePlano(id);
}
