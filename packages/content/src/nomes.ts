import type { Partida } from '@xadrez/core';

/** Resumo curto da posição (cyrb53). Encolhe o arquivo sem colisão entre as conhecidas. */
export function chaveDaPosicao(fen: string): string {
  // Sem os contadores de lances: a mesma posição por outro caminho tem a mesma chave.
  const texto = fen.split(' ').slice(0, 4).join(' ');
  let [a, b] = [0xdeadbeef, 0x41c6ce57];
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

export type LivroDeNomes = { nomes: string[]; posicoes: Record<string, number> };
export type AberturaDaPartida = {
  nome: string | null;
  eco: string | null;
  /** Quantos meios-lances seguiram posições conhecidas. */
  naTeoria: number;
};

export function reconhecerAbertura(partida: Partida, livro: LivroDeNomes): AberturaDaPartida {
  const achada: AberturaDaPartida = { nome: null, eco: null, naTeoria: 0 };
  partida.posicoes.forEach((_, i) => {
    const indice = livro.posicoes[chaveDaPosicao(partida.fenEm(i))];
    if (indice === undefined) return;
    if (i === achada.naTeoria + 1) achada.naTeoria = i;
    const nome = livro.nomes[indice];
    if (nome) [achada.eco, achada.nome] = [nome.slice(0, 3), nome.slice(4)];
  });
  return achada;
}
