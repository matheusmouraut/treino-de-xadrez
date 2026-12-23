import type { Chess } from 'chessops/chess';
import { posicaoDeFen } from './regras.ts';

/** Busca em português, sem servidor. Devolve trechos que existem; nunca escreve uma resposta. */
export type Trecho = {
  id: string;
  titulo: string;
  texto: string;
  /** De que parte saiu, como a seção do livro. A parte também conta, e só o melhor trecho dela volta. */
  grupo?: string;
  /** Onde o grupo fica, como o capítulo. Só ajuda a achar. */
  capitulo?: string | undefined;
};
export type Achado = { id: string; nota: number };

const VAZIAS = new Set(
  (
    'a ao aos as com como da das de do dos e em entre era essa esse esta este eu foi ha isso isto ja ' +
    'la mais mas me mesmo meu minha muito na nao nas nem no nos num numa o os ou para pela pelas ' +
    'pelo pelos por porque qual quais quando quanto quantos que quem sao se sem ser seu seus sua ' +
    'suas so tambem tem ter um uma umas uns voce vou vez xadrez devo deve devem posso pode fazer ' +
    'faz faco fico ficar melhor serve significa sobre explica explicar tenho jogar joga jogo jogador ' +
    'lance lances partida partidas usar uso leva levar parece parecer estando relacao deixar estar acontece livro capablanca diz dizer coisa ai entao cada ate'
  ).split(' '),
);
/** Palavras que quem pergunta usa e o texto escreve de outro jeito. */
const SINONIMOS: string[][] = [
  ['rainha', 'dama'],
  ['armadilha', 'cilada', 'golpe'],
  ['afogado', 'afogamento', 'empate'],
  ['empatar', 'empate', 'perpetuo'],
  ['vencer', 'ganhar', 'vitoria', 'ganho'],
  ['comeco', 'abertura', 'inicio'],
  ['comecar', 'abertura', 'iniciar'],
  ['fraqueza', 'buraco', 'fraco'],
  ['casa fraca', 'buraco'],
  ['promover', 'dama', 'promocao', 'coroar'],
  ['meio', 'central', 'centro'],
  ['linha', 'coluna', 'fileira'],
  ['comparar', 'relativo', 'valor'],
  ['vale', 'valor', 'relativo'],
  ['tomar', 'capturar'],
  ['trocar', 'troca'],
  ['tirar', 'expulsar', 'desalojar'],
  ['sacrificar', 'sacrificio'],
  ['atacar', 'ataque'],
  ['rocar', 'roque'],
  ['plano', 'planejar', 'estrategia'],
  ['rapido', 'depressa', 'tempo'],
  ['desenvolver', 'desenvolvimento'],
  ['distancia', 'distante', 'longe'],
  ['frente', 'vantagem', 'ganha'],
  ['acomodar', 'relaxar', 'seguro', 'segura'],
  ['trocar', 'troca', 'simplificar'],
  ['criar', 'obter', 'conseguir', 'formar'],
  ['executar', 'execucao', 'cumprir'],
  ['ativa', 'atividade', 'mobilidade', 'agressiva'],
  ['fora', 'isolar', 'tirar'],
];

const semAcento = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Corta plural e terminações comuns, o bastante para juntar "peões" e "peão". */
export function raiz(palavra: string): string {
  // Peão passado é um nome: não pode se misturar com "passar".
  if (/^passad[oa]s?$/i.test(palavra)) return 'passado';
  const p = semAcento(palavra)
    .replace(/(oes|aes)$/, 'ao')
    .replace(/([aeiou])is$/, '$1l')
    .replace(/res$/, 'r')
    .replace(/s$/, '');
  const curta = p.replace(
    /(amento|imento|acao|icao|cao|mente|ando|endo|indo|ado|ido|ada|ida|ar|er|ir)$/,
    '',
  );
  return (curta.length >= 4 ? curta : p).replace(/[aeo]$/, '').slice(0, 9);
}
const palavras = (texto: string) => semAcento(texto).match(/[a-z]+[1-8]?|\d+/g) ?? [];
const termos = (texto: string) =>
  palavras(texto)
    .filter((p) => !VAZIAS.has(p))
    .map(raiz);

const TROCAS = new Map<string, Set<string>>();
for (const grupo of SINONIMOS)
  for (const a of grupo)
    for (const b of grupo) {
      const [de, para] = [raiz(a), raiz(b)];
      if (de !== para) TROCAS.set(de, (TROCAS.get(de) ?? new Set()).add(para));
    }

/** O que está no título soma por fora: ali a palavra diz do que o trecho trata. */
const PESO_DO_TITULO = 1;
const PESO_DO_SINONIMO = 0.55;
/** Quanto a parte inteira soma na nota do trecho. */
const PESO_DO_GRUPO = 1;
/** Quanto da pergunta a parte precisa cobrir. Abaixo disso, melhor dizer que não achou. */
const COBRE = 0.55;
/** Quando o título da parte já traz uma palavra pedida, ela trata do assunto: basta menos. */
const COBRE_COM_TITULO = 0.35;
/** Palavra que nenhum texto tem pesa menos: costuma ser jeito de falar, não assunto. */
const PESO_DA_DESCONHECIDA = 0.6;
/** E quanto precisa estar no próprio trecho que vai ser citado. */
const COBRE_O_TRECHO = 0.3;

type Lista = {
  onde: Map<string, Map<string, number>>;
  titulo: Map<string, Set<string>>;
  tamanho: Map<string, number>;
  medio: number;
};
export type Indice = { trechos: Lista; grupos: Lista; grupoDe: Map<string, string> };

function listar(textos: Iterable<Pick<Trecho, 'id' | 'titulo' | 'texto' | 'capitulo'>>): Lista {
  const onde: Lista['onde'] = new Map();
  const titulos: Lista['titulo'] = new Map();
  const tamanho = new Map<string, number>();
  for (const { id, titulo, texto, capitulo = '' } of textos) {
    const somar = (termo: string, peso: number) => {
      const lista = onde.get(termo) ?? new Map<string, number>();
      lista.set(id, (lista.get(id) ?? 0) + peso);
      onde.set(termo, lista);
    };
    const doTexto = termos(texto);
    for (const t of doTexto) somar(t, 1);
    const doTitulo = new Set(termos(titulo));
    for (const t of new Set([...doTitulo, ...termos(capitulo)])) somar(t, 1);
    titulos.set(id, doTitulo);
    tamanho.set(id, doTexto.length);
  }
  const soma = [...tamanho.values()].reduce((a, b) => a + b, 0);
  return { onde, titulo: titulos, tamanho, medio: soma / Math.max(1, tamanho.size) };
}

export function indexar(trechos: readonly Trecho[]): Indice {
  const grupoDe = new Map(trechos.map((t) => [t.id, t.grupo ?? t.id]));
  const grupos = new Map<string, Trecho>();
  for (const { id, titulo, texto, capitulo, grupo = id } of trechos) {
    const antes = grupos.get(grupo);
    if (antes) antes.texto += ` ${texto}`;
    else grupos.set(grupo, { id: grupo, titulo, texto, capitulo });
  }
  return { trechos: listar(trechos), grupos: listar(grupos.values()), grupoDe };
}

/** BM25, com sinônimos valendo menos. `cobre` é a parte da pergunta que apareceu. */
function pontuar({ onde, titulo, tamanho, medio }: Lista, pedidos: string[]) {
  const raridade = (termo: string) => {
    const em = onde.get(termo)?.size ?? 0;
    const rara = Math.log(1 + (tamanho.size - em + 0.5) / (em + 0.5));
    return em ? rara : rara * PESO_DA_DESCONHECIDA;
  };
  const total = pedidos.reduce((s, t) => s + raridade(t), 0);
  const notas = new Map<string, { nota: number; cobre: number; noTitulo: boolean }>();
  for (const pedido of pedidos) {
    const peso = raridade(pedido);
    const melhor = new Map<string, number>();
    const comTitulo = new Set<string>();
    for (const termo of [pedido, ...(TROCAS.get(pedido) ?? [])]) {
      const fator = termo === pedido ? 1 : PESO_DO_SINONIMO;
      for (const [id, vezes] of onde.get(termo) ?? []) {
        const comprido = 0.4 + 0.6 * ((tamanho.get(id) ?? 0) / medio);
        const noTitulo = titulo.get(id)?.has(termo) ? PESO_DO_TITULO : 0;
        if (noTitulo) comTitulo.add(id);
        const nota = fator * ((vezes * 2.2) / (vezes + 1.2 * comprido) + noTitulo);
        melhor.set(id, Math.max(melhor.get(id) ?? 0, nota));
      }
    }
    for (const [id, nota] of melhor) {
      const antes = notas.get(id) ?? { nota: 0, cobre: 0, noTitulo: false };
      notas.set(id, {
        nota: antes.nota + (nota * peso) / total,
        cobre: antes.cobre + peso / total,
        noTitulo: antes.noTitulo || comTitulo.has(id),
      });
    }
  }
  return notas;
}

export function buscar(indice: Indice, pergunta: string, quantos = 8): Achado[] {
  const pedidos = [...new Set(termos(pergunta))];
  if (!pedidos.length) return [];
  const grupos = pontuar(indice.grupos, pedidos);
  const melhores = new Map<string, Achado>();
  for (const [id, trecho] of pontuar(indice.trechos, pedidos)) {
    const chave = indice.grupoDe.get(id) ?? id;
    const grupo = grupos.get(chave);
    if (!grupo || trecho.cobre < COBRE_O_TRECHO) continue;
    if (grupo.cobre < (grupo.noTitulo ? COBRE_COM_TITULO : COBRE)) continue;
    const nota = trecho.nota * trecho.cobre + PESO_DO_GRUPO * grupo.nota * grupo.cobre;
    if (nota > (melhores.get(chave)?.nota ?? 0)) melhores.set(chave, { id, nota });
  }
  return [...melhores.values()].sort((a, b) => b.nota - a.nota).slice(0, quantos);
}

/** O pedaço do trecho em volta do que foi pedido, com as palavras achadas separadas para grifar. */
export function grifar(texto: string, pergunta: string, tamanho = 260) {
  const pedidos = new Set(termos(pergunta).flatMap((t) => [t, ...(TROCAS.get(t) ?? [])]));
  const partes = texto.split(/(\p{L}+)/u).map((parte) => ({
    texto: parte,
    grifo: /\p{L}/u.test(parte) && !VAZIAS.has(semAcento(parte)) && pedidos.has(raiz(parte)),
  }));
  let antes = 0;
  const primeira = partes.findIndex((p) => {
    if (p.grifo) return true;
    antes += p.texto.length;
    return false;
  });
  // Começa um pouco antes da primeira palavra achada, sempre em começo de palavra.
  let pular = primeira < 0 || texto.length <= tamanho ? 0 : Math.max(0, antes - tamanho / 3);
  const saida: { texto: string; grifo: boolean }[] = [];
  let soma = 0;
  for (const parte of partes) {
    if (pular > 0) {
      pular -= parte.texto.length;
      if (pular <= 0) saida.push({ texto: '… ', grifo: false });
      continue;
    }
    if (soma > tamanho) {
      saida.push({ texto: '…', grifo: false });
      break;
    }
    soma += parte.texto.length;
    const ultima = saida.at(-1);
    if (ultima && ultima.grifo === parte.grifo) ultima.texto += parte.texto;
    else saida.push({ ...parte });
  }
  return saida;
}

/* Busca por posição */

const LADOS = ['white', 'black'] as const;
const PECAS = ['queen', 'rook', 'bishop', 'knight'] as const;

/** Quanto duas posições se parecem, de 0 a 1: os peões pesam mais, depois o material. */
export function semelhanca(a: Chess, b: Chess): number {
  let juntos = 0;
  let todos = 0;
  let sobra = 0;
  let pecas = 0;
  for (const lado of LADOS) {
    const [pa, pb] = [a, b].map((x) => x.board.pieces(lado, 'pawn')) as [
      ReturnType<Chess['board']['pieces']>,
      ReturnType<Chess['board']['pieces']>,
    ];
    juntos += pa.intersect(pb).size();
    todos += pa.union(pb).size();
    for (const peca of PECAS) {
      const [qa, qb] = [a.board.pieces(lado, peca).size(), b.board.pieces(lado, peca).size()];
      sobra += Math.abs(qa - qb);
      pecas += Math.max(qa, qb);
    }
  }
  const peoes = todos ? juntos / todos : 1;
  const material = pecas ? 1 - sobra / pecas : 1;
  const mesma = a.board.occupied.xor(b.board.occupied).isEmpty() ? 0.1 : 0;
  return Math.round((peoes * 0.6 + material * 0.3 + mesma) * 100) / 100;
}

const PARECE = 0.72;
export type PosicaoGuardada = { id: string; fen: string };

export function parecidas(fen: string, lista: readonly PosicaoGuardada[], quantas = 8): Achado[] {
  const alvo = posicaoDeFen(fen);
  return lista
    .map(({ id, fen: outra }) => ({ id, nota: semelhanca(alvo, posicaoDeFen(outra)) }))
    .filter(({ nota }) => nota >= PARECE)
    .sort((a, b) => b.nota - a.nota)
    .slice(0, quantas);
}
