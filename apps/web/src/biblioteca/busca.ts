import { quadrosDo, type TrechoDoLivro, trechosDoLivro } from '@xadrez/content';
import { buscar, type Indice, indexar, parecidas } from '@xadrez/core';
import { banco } from '../dados/banco.ts';
import { CONCEITOS, type Conceito } from './conceitos.ts';
import { abrirTodas, type Obra } from './dados.ts';

export type TrechoAchado = TrechoDoLivro & { obra: Obra };

const indiceDosConceitos = indexar(
  CONCEITOS.map((c) => ({ id: c.id, titulo: c.nome, texto: c.texto })),
);
export const buscarConceitos = (pergunta: string, quantos = 3): Conceito[] =>
  buscar(indiceDosConceitos, pergunta, quantos).flatMap(
    ({ id }) => CONCEITOS.find((c) => c.id === id) ?? [],
  );

type Pronto = { indice: Indice; trechos: Map<string, TrechoAchado> };
let pronto: { quais: string; indice: Promise<Pronto> } | null = null;

async function montar(): Promise<Pronto> {
  const trechos = (await abrirTodas()).flatMap((obra) =>
    trechosDoLivro(obra, obra.id).map((t) => ({ ...t, obra })),
  );
  return { indice: indexar(trechos), trechos: new Map(trechos.map((t) => [t.id, t])) };
}

/** Trechos dos livros, um por seção. Lista vazia quer dizer que nenhum sustenta a resposta. */
export async function buscarNosLivros(pergunta: string, quantos = 8): Promise<TrechoAchado[]> {
  const quais = (await banco.meusLivros.toCollection().primaryKeys()).join();
  // Arquivo novo ou apagado refaz o índice.
  if (pronto?.quais !== quais) {
    const novo = { quais, indice: montar() };
    novo.indice.catch(() => {
      if (pronto === novo) pronto = null;
    });
    pronto = novo;
  }
  const { indice, trechos } = await pronto.indice;
  return buscar(indice, pergunta, quantos).flatMap(({ id }) => trechos.get(id) ?? []);
}

export type PosicaoAchada = {
  obra: Obra;
  secao: string;
  titulo: string;
  bloco: number;
  pagina: number;
  fen: string;
  igual: boolean;
};

const soPecas = (fen: string) => fen.split(' ').slice(0, 2).join(' ');

/** Onde a posição aparece, igual ou parecida, no máximo uma vez por seção. */
export async function buscarPosicao(fen: string): Promise<PosicaoAchada[]> {
  const todas = new Map<string, PosicaoAchada>();
  for (const obra of await abrirTodas()) {
    const quadros = obra.arvores.map(quadrosDo);
    for (const secao of obra.secoes) {
      for (let bloco = secao.de; bloco < secao.ate; bloco++) {
        const b = obra.blocos[bloco];
        if (!b) continue;
        const quadro = quadros[b.arvore ?? -1];
        const fens =
          b.t === 'diagrama'
            ? [b.fen]
            : [...b.pt.matchAll(/\[\[(\d+)/g)].flatMap(([, no]) => quadro?.(Number(no)).fen ?? []);
        for (const [i, esta] of fens.entries()) {
          // Três diagramas mostram só peões, sem rei.
          if (!/K/.test(esta)) continue;
          todas.set(`${obra.id}/${bloco}/${i}`, {
            obra,
            secao: secao.id,
            titulo: secao.titulo,
            bloco,
            pagina: b.pagina,
            fen: esta,
            igual: soPecas(esta) === soPecas(fen),
          });
        }
      }
    }
  }
  const iguais = [...todas].filter(([, p]) => p.igual).map(([id]) => id);
  const outras = parecidas(
    fen,
    [...todas].map(([id, p]) => ({ id, fen: p.fen })),
    200,
  ).map((a) => a.id);
  const vistas = new Set<string>();
  return [...iguais, ...outras]
    .flatMap((id) => todas.get(id) ?? [])
    .filter((p) => {
      const chave = `${p.obra.id}/${p.secao}`;
      if (vistas.has(chave)) return false;
      vistas.add(chave);
      return true;
    })
    .slice(0, 8);
}
