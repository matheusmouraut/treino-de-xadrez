import type { Chess } from 'chessops/chess';
import type { Role } from 'chessops/types';
import type { LanceAnalisado } from './analise.ts';
import { type Fato, fatosDaLinha, lerUci, pecasSoltas, type PecaEm, saldo } from './fatos.ts';
import { paraPortugues } from './notacao.ts';
import { Partida } from './partida.ts';

/** O que a pessoa deixou de fazer. Vira a lição da partida e, depois, prova para o mapa. */
export type Habito =
  | 'defesa'
  | 'casa-atacada'
  | 'ameaca-ignorada'
  | 'mate-sofrido'
  | 'tatica-sofrida'
  | 'mate-perdido'
  | 'tatica-perdida'
  | 'captura-perdida';

export type Comentario = {
  texto: string;
  habito: Habito | null;
  /** Casas para destacar no tabuleiro. */
  casas: string[];
  fato: Fato | null;
};

const NOME: Record<Role, [string, 'o' | 'a']> = {
  king: ['rei', 'o'],
  queen: ['dama', 'a'],
  rook: ['torre', 'a'],
  bishop: ['bispo', 'o'],
  knight: ['cavalo', 'o'],
  pawn: ['peão', 'o'],
};

const artigo = (p: PecaEm) => NOME[p.peca][1];
/** "o cavalo". */
export const comArtigo = (peca: Role) => `${NOME[peca][1]} ${NOME[peca][0]}`;
export const nomeDaPeca = (peca: Role) => NOME[peca][0];
/** "o cavalo de e5". */
export const chamar = (p: PecaEm) => `${artigo(p)} ${NOME[p.peca][0]} de ${p.casa}`;
const em = (p: PecaEm) => `n${chamar(p)}`;
const por = (p: PecaEm) => `d${chamar(p)}`;
export const inicial = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);
export const lista = (itens: string[]) =>
  itens.length < 2 ? (itens[0] ?? '') : `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}`;

/** Frase curta sobre um fato, sem dizer o lance. Serve para os dois lados. */
export function descrever(fato: Fato): string {
  switch (fato.tipo) {
    case 'mate':
      return fato.em === 1 ? 'xeque-mate' : `mate em ${fato.em}`;
    case 'peca-solta':
      return `${chamar(fato.alvo)} sem defesa suficiente`;
    case 'garfo':
      return `garfo ${por(fato.quem)} ${lista(fato.alvos.slice(0, 3).map(em))}`;
    case 'cravada':
      return `${chamar(fato.alvo)} ${artigo(fato.alvo) === 'a' ? 'cravada' : 'cravado'}, com ${chamar(fato.atras)} atrás`;
    case 'espeto':
      return `espeto ${por(fato.quem)}: ${chamar(fato.alvo)} sai e ${chamar(fato.atras)} fica`;
    case 'descoberto':
      return `ataque descoberto ${por(fato.quem)} ${em(fato.alvo)}`;
    case 'presa':
      return `${chamar(fato.alvo)} sem casa para fugir`;
    case 'promocao':
      return `promoção em ${fato.casa}`;
    case 'material':
      return `ganho de material, ${fato.pontos} pontos`;
  }
}

/** O mesmo fato, dito como o que o lance consegue. */
export function descreverFeito(fato: Fato): string {
  switch (fato.tipo) {
    case 'mate':
      return fato.em === 1 ? 'xeque-mate' : `começa um mate em ${fato.em}`;
    case 'peca-solta':
      return `ganha ${chamar(fato.alvo)}`;
    case 'cravada':
      return `crava ${chamar(fato.alvo)}: ${chamar(fato.atras)} está atrás`;
    case 'presa':
      return `prende ${chamar(fato.alvo)}, que não tem casa para fugir`;
    default:
      return descrever(fato);
  }
}

export function casasDoFato(fato: Fato): string[] {
  switch (fato.tipo) {
    case 'mate':
    case 'material':
      return [];
    case 'peca-solta':
      return [fato.alvo.casa];
    case 'garfo':
      return [fato.quem.casa, ...fato.alvos.map((a) => a.casa)];
    case 'cravada':
    case 'espeto':
      return [fato.quem.casa, fato.alvo.casa, fato.atras.casa];
    case 'descoberto':
      return [fato.quem.casa, fato.alvo.casa];
    case 'presa':
      return [fato.alvo.casa];
    case 'promocao':
      return [fato.casa];
  }
}

const ORDEM: Fato['tipo'][] = [
  'mate',
  'garfo',
  'espeto',
  'descoberto',
  'peca-solta',
  'cravada',
  'presa',
  'promocao',
];

type Achado = { fato: Fato; em: number };

/** O fato que melhor explica uma linha, ou nulo se ela não ganha nada concreto. */
export function fatoPrincipal(inicio: Chess, linha: readonly string[]): Achado | null {
  if (!linha.length) return null;
  const achados = fatosDaLinha(inicio, linha);
  const mate = achados.find((a) => a.fato.tipo === 'mate');
  if (mate) return mate;
  const cor = inicio.turn;
  let atual = inicio;
  // Conta o material depois de uma resposta do adversário, para troca não parecer ganho.
  const fim = linha.length % 2 ? linha.length - 1 : linha.length;
  for (const uci of linha.slice(0, fim)) {
    const nova = atual.clone();
    nova.play(lerUci(atual, uci));
    atual = nova;
  }
  const pontos = saldo(atual, cor) - saldo(inicio, cor);
  if (fim < 2 || pontos < 2) return null;
  const cedo = achados.filter((a) => a.em <= 2);
  cedo.sort((a, b) => a.em - b.em || ORDEM.indexOf(a.fato.tipo) - ORDEM.indexOf(b.fato.tipo));
  return cedo[0] ?? { em: 0, fato: { tipo: 'material', pontos } };
}

const sanDe = (posicao: Chess, uci: string) =>
  paraPortugues(Partida.daPosicao(posicao).jogar(uci).lances[0]?.san ?? uci);

export const HABITOS: Record<Habito, { nome: string; conselho: string }> = {
  defesa: {
    nome: 'Peça que perdeu a defesa',
    conselho: 'Antes de mover, veja o que essa peça estava defendendo.',
  },
  'casa-atacada': {
    nome: 'Casa atacada',
    conselho: 'Antes de soltar a peça, confira quem ataca a casa de chegada.',
  },
  'ameaca-ignorada': {
    nome: 'Ameaça sem resposta',
    conselho: 'Comece pelo lance do adversário: o que ele ataca agora?',
  },
  'mate-sofrido': {
    nome: 'Rei em perigo',
    conselho: 'Antes de jogar, confira cada xeque que o adversário terá.',
  },
  'tatica-sofrida': {
    nome: 'Golpe do adversário',
    conselho: 'Antes de jogar, procure xeques, capturas e ameaças do adversário.',
  },
  'mate-perdido': {
    nome: 'Mate que passou',
    conselho: 'Com o rei adversário exposto, olhe todos os xeques antes de outra coisa.',
  },
  'tatica-perdida': {
    nome: 'Golpe que passou',
    conselho: 'Procure primeiro xeques, capturas e ameaças seus.',
  },
  'captura-perdida': {
    nome: 'Peça de graça',
    conselho: 'A cada lance, veja se alguma peça do adversário ficou sem defesa.',
  },
};

/** Explica um lance pelo que ele permite, pelo que deixou passar ou pelo que consegue. */
export function comentarLance(pedido: {
  antes: Chess;
  lance: LanceAnalisado;
  /** Melhor linha antes do lance. */
  melhor: readonly string[];
  /** Melhor linha do adversário depois do lance. */
  resposta: readonly string[];
  /** O lance toma na casa em que o adversário acabou de tomar. */
  retoma?: boolean;
}): Comentario | null {
  const { antes, lance, melhor, resposta } = pedido;
  const depois = antes.clone();
  const jogado = lerUci(antes, lance.uci);
  depois.play(jogado);
  const contexto = [antes, depois];
  const pronto = (texto: string, habito: Habito | null, fato: Fato): Comentario | null => {
    const comentario = { texto: `${inicial(texto)}.`, habito, casas: casasDoFato(fato), fato };
    const lances = [...linhaEmSan(antes, melhor), ...linhaEmSan(depois, resposta)];
    lances.push(sanDe(antes, lance.uci));
    const validas = [
      ...contexto,
      ...posicoesDaLinha(antes, melhor),
      ...posicoesDaLinha(depois, resposta),
    ];
    return comentarioValido(comentario.texto, validas, lances) ? comentario : null;
  };

  if (lance.perda > 5) {
    const punicao = depois.isEnd() ? null : fatoPrincipal(depois, resposta);
    if (punicao) {
      const { fato } = punicao;
      const san = sanDe(depois, resposta[0] as string);
      if (fato.tipo === 'mate') {
        const texto =
          fato.em === 1
            ? `permite ${san}, xeque-mate`
            : `permite ${descrever(fato)}, a começar por ${san}`;
        return pronto(texto, 'mate-sofrido', fato);
      }
      if (fato.tipo === 'peca-solta') {
        const { alvo } = fato;
        const chegou = alvo.casa === lance.uci.slice(2, 4);
        const jaEstava = pecasSoltas(antes, antes.turn).some((p) => p.casa === alvo.casa);
        if (chegou) {
          return pronto(
            `${chamar(alvo)} pode ser ${tomado(alvo)} com ${san}`,
            'casa-atacada',
            fato,
          );
        }
        return jaEstava
          ? pronto(`${chamar(alvo)} já estava em perigo, e ${san} toma`, 'ameaca-ignorada', fato)
          : pronto(`deixa ${chamar(alvo)} sem defesa suficiente, e ${san} toma`, 'defesa', fato);
      }
      return pronto(`permite ${san}, com ${descrever(fato)}`, 'tatica-sofrida', fato);
    }
    const perdido = fatoPrincipal(antes, melhor);
    if (perdido) {
      const { fato } = perdido;
      const habito =
        fato.tipo === 'mate'
          ? 'mate-perdido'
          : fato.tipo === 'peca-solta'
            ? 'captura-perdida'
            : 'tatica-perdida';
      return pronto(
        fato.tipo === 'peca-solta'
          ? `${chamar(fato.alvo)} estava sem defesa suficiente`
          : `havia ${descrever(fato)}`,
        habito,
        fato,
      );
    }
    return null;
  }
  if (lance.perda > 2 || lance.classe === 'teoria') return null;
  const feito = fatoPrincipal(antes, [lance.uci, ...resposta]);
  if (!feito || feito.em > 0 || feito.fato.tipo === 'material') return null;
  // Retomar o que acabou de ser tomado é troca, não ganho.
  if (pedido.retoma && feito.fato.tipo === 'peca-solta') return null;
  return pronto(descreverFeito(feito.fato), null, feito.fato);
}

const tomado = (p: PecaEm) => (artigo(p) === 'a' ? 'tomada' : 'tomado');

function posicoesDaLinha(inicio: Chess, linha: readonly string[]): Chess[] {
  let atual = inicio;
  return linha.map((uci) => {
    const nova = atual.clone();
    nova.play(lerUci(atual, uci));
    return (atual = nova);
  });
}

function linhaEmSan(inicio: Chess, linha: readonly string[]): string[] {
  let partida = Partida.daPosicao(inicio);
  for (const uci of linha) partida = partida.jogar(uci);
  return partida.lances.map((l) => paraPortugues(l.san));
}

/** Escreve uma linha na notação em português. */
export const linhaEmPortugues = linhaEmSan;

const PECA_NA_CASA = /\b(rei|dama|torre|bispo|cavalo|peão) de ([a-h][1-8])\b/g;
const LANCE =
  /\b(?:[RDTBC][a-h1-8]{0,2}x?[a-h][1-8]|[a-h]x[a-h][1-8]|[a-h][1-8])(?:=[DTBC])?[+#]?|O-O(?:-O)?[+#]?/g;

/**
 * Última barreira: só passa o texto cujas peças estão mesmo nas casas citadas em alguma das
 * posições, e cujos lances existem nas linhas do motor.
 */
export function comentarioValido(
  texto: string,
  posicoes: readonly Chess[],
  lances: readonly string[],
): boolean {
  let resto = texto;
  for (const [trecho, nome, casa] of texto.matchAll(PECA_NA_CASA)) {
    const existe = posicoes.some((p) => {
      const indice = 'abcdefgh'.indexOf(casa?.charAt(0) ?? '') + (Number(casa?.charAt(1)) - 1) * 8;
      const peca = p.board.getRole(indice);
      return !!peca && NOME[peca][0] === nome;
    });
    if (!existe) return false;
    resto = resto.replace(trecho, '');
  }
  resto = resto.replace(/promoção em [a-h][18]/g, '');
  const conhecidos = new Set(lances);
  return [...resto.matchAll(LANCE)].every(([lance]) => conhecidos.has(lance));
}

export type Licao = { habito: Habito; vezes: number; custo: number };

/** Uma lição só: o hábito que mais custou chance na partida. */
export function licaoPrincipal(
  comentados: readonly { lance: LanceAnalisado; comentario: Comentario | null }[],
): Licao | null {
  const soma = new Map<Habito, Licao>();
  for (const { lance, comentario } of comentados) {
    const habito = comentario?.habito;
    if (!habito || lance.perda <= 10) continue;
    const atual = soma.get(habito) ?? { habito, vezes: 0, custo: 0 };
    soma.set(habito, { habito, vezes: atual.vezes + 1, custo: atual.custo + lance.perda });
  }
  return [...soma.values()].sort((a, b) => b.custo - a.custo)[0] ?? null;
}

/** O que o adversário faria se a vez fosse dele. Nulo quando não há nada concreto. */
export function lerAmeaca(
  posicaoDele: Chess,
  linhaDele: readonly string[],
): { texto: string; fato: Fato; casas: string[] } | null {
  const achado = fatoPrincipal(posicaoDele, linhaDele);
  if (!achado) return null;
  const { fato } = achado;
  // Dizer com qual lance é o que ensina a ver a ameaça. A resposta continua com a pessoa.
  const san = (linhaEmPortugues(posicaoDele, linhaDele.slice(0, 1))[0] ?? '').replace(/[+#]$/, '');
  const texto =
    fato.tipo === 'peca-solta'
      ? `${inicial(chamar(fato.alvo))} está em perigo.`
      : fato.tipo === 'mate'
        ? `O adversário ameaça ${descrever(fato)} com ${san}.`
        : fato.tipo === 'material'
          ? `O adversário ameaça ganhar material com ${san}.`
          : `O adversário ameaça ${san}: ${descrever(fato)}.`;
  const validas = [posicaoDele, ...posicoesDaLinha(posicaoDele, linhaDele)];
  return comentarioValido(texto, validas, [san]) ? { texto, fato, casas: casasDoFato(fato) } : null;
}

const TEMA: Record<Fato['tipo'], string> = {
  mate: 'Há um mate.',
  garfo: 'Uma peça sua pode atacar duas coisas ao mesmo tempo.',
  espeto: 'Há duas peças na mesma linha: a da frente sai, a de trás fica.',
  cravada: 'Uma peça do adversário não pode sair do lugar sem expor outra.',
  descoberto: 'Uma peça sua pode sair da frente de outra.',
  'peca-solta': 'Uma peça do adversário está mal defendida.',
  presa: 'Uma peça do adversário não tem para onde fugir.',
  promocao: 'Um peão está perto de promover.',
  material: 'Há como ganhar material.',
};

/** Quatro passos, do mais vago ao lance: pergunta, tema, peça e lance. Todos vêm da linha. */
export function dicas(antes: Chess, melhor: readonly string[]): [string, string, string, string] {
  const uci = melhor[0] as string;
  const lance = lerUci(antes, uci);
  const san = sanDe(antes, uci);
  const fato = fatoPrincipal(antes, melhor)?.fato ?? null;
  const ameacado = pecasSoltas(antes, antes.turn)[0];
  const peca = antes.board.getRole(lance.from) as Role;
  const pergunta = antes.isCheck()
    ? 'Seu rei está em xeque. Dá para fugir, bloquear ou tomar?'
    : fato
      ? 'Quais são seus xeques, capturas e ameaças nesta posição?'
      : ameacado
        ? 'O que o adversário está ameaçando?'
        : 'Qual das suas peças está pior colocada?';
  const jeito = /[+#]$/.test(san)
    ? 'Procure um xeque.'
    : san.includes('x')
      ? 'Procure uma captura.'
      : san.startsWith('O-O')
        ? 'Pense na segurança do rei.'
        : ameacado
          ? 'Há uma peça sua para proteger ou tirar do ataque.'
          : peca === 'pawn'
            ? 'É um lance de peão.'
            : 'É um lance de peça, sem captura nem xeque.';
  const quem: PecaEm = { casa: uci.slice(0, 2) as PecaEm['casa'], peca, cor: antes.turn };
  return [
    pergunta,
    fato ? TEMA[fato.tipo] : jeito,
    `Olhe para ${chamar(quem)}.`,
    `O lance é ${san}.`,
  ];
}
