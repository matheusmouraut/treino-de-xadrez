import type { Cor, Peca } from '@xadrez/core';

/** Peças originais deste projeto, em grade de 48. A classe "d" é o detalhe e a "o" é o olho. */
export const JOGOS = {
  bloco: {
    pawn: '<path d="M18.500 22h11c0 8 5 9 6 15h-23c1-6 6-7 6-15Z"/><circle cx="24" cy="14.500" r="7.800"/><path d="M10 37h28v6H10Z"/>',
    knight:
      '<path d="M14.500 37c0-8 3.500-11 8-15.500L12.500 25 9 18 19.500 9V4l6 3.500C35 9 39 18.500 36 37Z"/><path d="M10 37h28v6H10Z"/><path class="d" d="M29 13.500c3.500 4 4.300 9.500 3.500 17"/><circle class="o" cx="20.500" cy="14.500" r="1.700"/>',
    bishop:
      '<path d="M19 26h10c.5 6 4 7 5 11H14c1-4 4.500-5 5-11Z"/><path d="M24 4c9.500 7 11 15.500 5.500 22h-11C13 19.500 14.500 11 24 4Z"/><path d="M10 37h28v6H10Z"/><path class="d" d="m24.500 18.500 5.500-6.500"/>',
    rook: '<path d="M16 20h16v17H16Z"/><path d="M11 7h7v4.500h3V7h6v4.500h3V7h7v13H11Z"/><path d="M10 37h28v6H10Z"/><path class="d" d="M16 26h16"/>',
    queen:
      '<path d="M14.500 27h19L36 37H12Z"/><path d="m8 11 8 6.500L18.500 6 24 15l5.500-9L32 17.500 40 11l-6.500 16h-19Z"/><path d="M10 37h28v6H10Z"/><path class="d" d="M15.500 27h17"/>',
    king: '<path d="M16 27h16l3 10H13Z"/><path d="M21.700 2h4.600v3.700H30v4.200h-3.700V14h-4.600V9.900H18V5.700h3.700Z"/><path d="M24 16c3.500-5.500 14.500-4 14.500 3.500 0 4-3 6-6.500 7.500H16c-3.500-1.500-6.500-3.500-6.500-7.500C9.500 12 20.500 10.500 24 16Z"/><path d="M10 37h28v6H10Z"/><path class="d" d="M24 17v9.500"/>',
  },
  classica: {
    pawn: '<path d="M12.5 42v-3.2c0-1.4 1-2.3 2.6-2.8C18.500 34 20.300 30 20.600 24.500h6.800C27.700 30 29.500 34 32.900 36c1.600.5 2.600 1.400 2.600 2.800V42Z"/><rect x="17" y="21.500" width="14" height="3.600" rx="1.800"/><circle cx="24" cy="15.500" r="6.300"/>',
    knight:
      '<path d="M14 36.500c-.4-7 7.600-9.500 9.300-15.500-2.300 2.200-5 2.200-7 4.400-1.300 1.500-4.300 1.300-5.300-1.300-.7-2 2.300-6.200 4-10 1-2.200 2.200-3.400 3.800-4.300L19 5.200l5 3.300c8.500 1.200 13.300 9.500 11 28Z"/><rect x="11" y="36.500" width="26.500" height="5.500" rx="1.600"/><path class="d" d="M27 13.500c4 3.500 5.300 9 4.300 17"/><circle class="o" cx="20" cy="15" r="1.300"/>',
    bishop:
      '<path d="M13 42v-3c0-1.500 1-2.400 2.700-3 3.300-2 4.800-5.500 5-10.500h6.600c.2 5 1.700 8.500 5 10.500 1.700.6 2.700 1.500 2.700 3v3Z"/><path d="M24 7.500c5.700 4 8.300 9.500 5 15.500H19c-3.300-6-.7-11.500 5-15.500Z"/><rect x="16.500" y="22.300" width="15" height="3.600" rx="1.800"/><circle cx="24" cy="6.200" r="2.500"/><path class="d" d="m24.500 17.500 4-5.200"/>',
    rook: '<path d="M16 36.500c2-3.500 2.700-8 2.700-15.500h10.600c0 7.500.7 12 2.700 15.500Z"/><path d="M13.500 8h5v3.400h3V8h5v3.400h3V8h5v9.500l-3 3.500h-15l-3-3.500Z"/><rect x="11.500" y="36.500" width="25" height="5.500" rx="1.600"/><path class="d" d="M17 21h14"/>',
    queen:
      '<path d="M15.500 36.500c3.500-3.500 4.700-8 4.700-13h7.600c0 5 1.200 9.500 4.700 13Z"/><path d="m11.500 11 5.300 5.500 2.700-8 4.500 7 4.500-7 2.700 8 5.300-5.500L32 23H16Z"/><rect x="15" y="21.700" width="18" height="3.700" rx="1.800"/><rect x="11" y="36.500" width="26" height="5.500" rx="1.600"/><circle cx="11.300" cy="9.700" r="2"/><circle cx="19.400" cy="7.200" r="2"/><circle cx="28.600" cy="7.200" r="2"/><circle cx="36.700" cy="9.700" r="2"/>',
    king: '<path d="M15.500 36.500c3.500-3.500 4.700-8 4.700-13h7.600c0 5 1.200 9.500 4.700 13Z"/><path d="M22.400 2.800h3.200v2.900h3v3h-3v3.500h-3.200V8.700h-3v-3h3Z"/><path d="M24 12c7.700-1.800 11.700 3.700 8 11H16c-3.700-7.300.3-12.800 8-11Z"/><rect x="15" y="21.700" width="18" height="3.700" rx="1.800"/><rect x="11" y="36.500" width="26" height="5.500" rx="1.600"/>',
  },
  geometrica: {
    pawn: '<path d="M18.500 22h11L34 41H14Z"/><circle cx="24" cy="16" r="6.800"/>',
    knight:
      '<path d="M14 41c0-9 3.500-12 8-15.500l-9.500 1L10 20 20.500 9.500V5l5 4C33.500 11 37 20 34 41Z"/><circle class="o" cx="21.500" cy="15.500" r="1.500"/>',
    bishop:
      '<path d="M24 5c6 6 8 12.500 5.500 19L34 41H14l4.500-17C16 17.500 18 11 24 5Z"/><path class="d" d="m24 19 5-6"/>',
    rook: '<path d="M13 8h5.500v4h2.700V8h5.600v4h2.700V8H35v12h-4l2.500 21h-19L17 20h-4Z"/>',
    queen:
      '<path d="m10 10 8 7 6-10 6 10 8-7-5.500 16L34 41H14l1.500-15Z"/><path class="d" d="M15.500 27h17"/>',
    king: '<path d="M21.800 3h4.400v4h4v4.200h-4V15h-4.400v-3.800h-4V7h4Z"/><path d="M12.500 15h23l-3.500 11 2 15H14l2-15Z"/><path class="d" d="M16 27h16"/>',
  },
} satisfies Record<string, Record<Peca, string>>;

export type JogoDePecas = keyof typeof JOGOS;

const TINTA: Record<Cor, { corpo: string; traco: string; detalhe: string }> = {
  white: { corpo: '#fff', traco: '#20242d', detalhe: '#20242d' },
  black: { corpo: '#262a34', traco: '#0d0f14', detalhe: '#fff' },
};

function comoFundo(jogo: JogoDePecas, cor: Cor, peca: Peca): string {
  const { corpo, traco, detalhe } = TINTA[cor];
  const desenho = JOGOS[jogo][peca]
    .replaceAll('class="d"', `fill="none" stroke="${detalhe}"`)
    .replaceAll('class="o"', `fill="${detalhe}" stroke="none"`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="${corpo}" stroke="${traco}" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">${desenho}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** Regras de CSS que vestem as peças do tabuleiro com o jogo escolhido. */
export function cssDasPecas(jogo: JogoDePecas): string {
  return (['white', 'black'] as const)
    .flatMap((cor) =>
      (Object.keys(JOGOS[jogo]) as Peca[]).map(
        (peca) => `.cg-wrap piece.${peca}.${cor}{background-image:${comoFundo(jogo, cor, peca)}}`,
      ),
    )
    .join('');
}
