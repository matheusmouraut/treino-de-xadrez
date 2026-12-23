/**
 * Fileira de trás sorteada, igual para os dois lados, com bispos em casas de cores diferentes. É a
 * versão antiga do Chess960: sem roque, então o rei pode nascer em qualquer coluna.
 */
export function fileiraSorteada(acaso: () => number = Math.random): string {
  const livres = [0, 1, 2, 3, 4, 5, 6, 7];
  const casas: string[] = [];
  const tirar = (peca: string, serve: (c: number) => boolean = () => true) => {
    const podem = livres.filter(serve);
    const c = podem[Math.floor(acaso() * podem.length)] as number;
    livres.splice(livres.indexOf(c), 1);
    casas[c] = peca;
  };
  tirar('b', (c) => c % 2 === 0);
  tirar('b', (c) => c % 2 === 1);
  for (const peca of 'qnnrrk') tirar(peca);
  const fileira = casas.join('');
  return `${fileira}/pppppppp/8/8/8/8/PPPPPPPP/${fileira.toUpperCase()} w - - 0 1`;
}
