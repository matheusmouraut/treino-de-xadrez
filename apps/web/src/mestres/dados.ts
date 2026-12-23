import {
  abrirDaEstante,
  abrirEstilos,
  type EstiloDaPessoa,
  encontrarEstilo,
  ESTANTE,
  lancesDaComentada,
  lancesDoLivro,
  PARTIDAS_PARA_ESTILO,
  type ParaAdivinhar,
  type PartidaParaAdivinhar,
  partidasParaAdivinhar,
  TEXTO_DO_TRACO,
} from '@xadrez/content';
import { medirPartida, type Traco } from '@xadrez/core';
import { useEffect, useState } from 'react';
import { banco, forcaEm, partidaDe } from '../dados/banco.ts';

const LIVRO = 'chess-fundamentals';

export const PARA_ADIVINHAR: readonly PartidaParaAdivinhar[] = partidasParaAdivinhar(
  ESTANTE.find((e) => e.ficha.id === LIVRO)?.secoes ?? [],
);

export async function lancesPara(id: string): Promise<ParaAdivinhar | null> {
  if (!id.startsWith('livro-')) return lancesDaComentada(id);
  const livro = await abrirDaEstante(LIVRO);
  return livro && lancesDoLivro(livro, id.slice('livro-'.length));
}

/** Indefinido enquanto carrega, nulo quando falhou. `ler` não pode mudar entre desenhos. */
export function useCarregado<T>(ler: () => Promise<T>): T | null | undefined {
  const [lido, setLido] = useState<{ de: () => Promise<T>; valor: T | null }>();
  useEffect(() => {
    let vale = true;
    ler().then(
      (valor) => vale && setLido({ de: ler, valor }),
      () => vale && setLido({ de: ler, valor: null }),
    );
    return () => {
      vale = false;
    };
  }, [ler]);
  return lido?.de === ler ? lido.valor : undefined;
}

/** Mais que isto pesa no aparelho e não muda a conta. */
const RECENTES = 300;
export type LeituraDoEstilo = { partidas: number; estilo: EstiloDaPessoa | null };

export async function lerMeuEstilo(): Promise<LeituraDoEstilo> {
  const registros = await banco.partidas.orderBy('atualizada').reverse().limit(RECENTES).toArray();
  const medidas = registros.flatMap((r) => {
    // Posição montada não mostra o jeito de jogar da pessoa.
    if (!r.fim || r.inicial) return [];
    const m = medirPartida(partidaDe(r), r.cor);
    return m ? [m] : [];
  });
  if (medidas.length < PARTIDAS_PARA_ESTILO) return { partidas: medidas.length, estilo: null };
  const [estilos, forca] = await Promise.all([abrirEstilos(), forcaEm('rápida')]);
  return { partidas: medidas.length, estilo: encontrarEstilo(medidas, forca.rating, estilos) };
}

export function escreverMedida(traco: Traco, valor: number): string {
  const { unidade } = TEXTO_DO_TRACO[traco];
  if (unidade === 'por cento') return `${Math.round(valor * 100)}%`;
  if (unidade === 'lances') return `${Math.round(valor)} lances`;
  return valor.toLocaleString('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
}
