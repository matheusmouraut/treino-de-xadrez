import type { Cor, Peca } from '@xadrez/core';
import { memo } from 'react';
import { JOGOS, type JogoDePecas } from './pecas.ts';

// Todo SVG daqui é constante do código. Nenhum texto do usuário entra em dangerouslySetInnerHTML.

const LADRILHO = {
  rei: '<path class="z2" d="M0 0h40a40 40 0 0 1-40 40Z"/><path class="z3" d="M0 0h26a26 26 0 0 1-26 26Z"/><path class="z1" d="M0 0h12a12 12 0 0 1-12 12Z"/>',
  cavalo: '<path class="z2" d="M0 0h14v26h26v14H0Z"/><path class="z3" d="M26 0h14v14H26Z"/>',
  bispo:
    '<path class="z2" d="M0 0 40 40H0Z"/><path class="z3" d="M40 0v20L20 0Z"/><path class="z4" d="M0 40V26l14 14Z"/>',
  torre:
    '<path class="z2" d="M13 0h14v40H13Z"/><path class="z3" d="M0 13h13v14H0Z"/><path class="z4" d="M27 13h13v14H27Z"/>',
  peao: '<path class="z2" d="M0 20 20 0l20 20v20L20 20 0 40Z"/><path class="z3" d="M8 40l12-12 12 12Z"/>',
  dama: '<path class="z2" d="M0 0q40 0 40 40Q0 40 0 0Z"/><path class="z3" d="M40 0v14A14 14 0 0 1 26 0Z"/><path class="z4" d="M0 40V26a14 14 0 0 1 14 14Z"/>',
};
export type TipoDeAzulejo = keyof typeof LADRILHO;

/** Padrão tirado do jeito de uma peça andar. Os giros são fixos por posição. */
export const Azulejo = memo(function Azulejo(props: {
  tipo: TipoDeAzulejo;
  colunas: number;
  linhas: number;
}) {
  const { tipo, colunas, linhas } = props;
  let html = '';
  for (let y = 0; y < linhas; y++) {
    for (let x = 0; x < colunas; x++) {
      const giro = ((x * 7 + y * 5 + ((x * y) % 3) * 3 + ((x ^ y) & 3)) % 4) * 90;
      html += `<g transform="translate(${x * 40} ${y * 40}) rotate(${giro} 20 20)"><path class="z${(x + y) % 5 === 0 ? 4 : 1}" d="M0 0h40.5v40.5H0Z"/>${LADRILHO[tipo]}</g>`;
    }
  }
  return (
    <svg
      className="azulejo"
      viewBox={`0 0 ${colunas * 40} ${linhas * 40}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
});

const olho = (x: number, y: number, dx = 0, dy = 0, r = 6) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x + dx}" cy="${y + dy}" r="${r * 0.52}" fill="#15181f"/>`;
const arco = (x: number, y: number, c: number) => `<path d="M${x - 5} ${y}q5 ${c} 10 0"/>`;

const ROSTO = {
  normal: `${olho(39, 33, 1.5, -1.5)}${olho(59, 33, 1.5, -1.5)}<g class="tr"><path d="M44 45q5 3.500 10 0"/></g>`,
  pensando: `${olho(39, 33, 2, -3)}${olho(59, 33, 2, -3)}<g class="tr"><path d="M33 22l11-2M54 23l11 2M45 46h9"/></g>`,
  alerta: `${olho(38, 32, 0, 0, 7.5)}${olho(60, 32, 0, 0, 7.5)}<g class="tr"><path d="M31 19l10-3M67 19l-10-3"/></g><ellipse cx="49" cy="47" rx="3.500" ry="4.500" fill="#15181f"/>`,
  contente: `<g class="tr">${arco(39, 34, -8)}${arco(59, 34, -8)}<path d="M41 42q8 9 16 0"/></g>`,
  quieto: `<g class="tr">${arco(39, 32, 6)}${arco(59, 32, 6)}<path d="M45 45h8"/></g>`,
};
export type Humor = keyof typeof ROSTO;

/** O professor. Cada expressão tem função: ver DESIGN.md. */
export const PeaoProfessor = memo(function PeaoProfessor({ humor = 'normal' }: { humor?: Humor }) {
  const corpo =
    '<path class="co" d="M35 56h28c0 16 13 18 17 32H18c4-14 17-16 17-32Z"/><path class="go" d="M27 54h44v9H27Z"/><circle class="co" cx="49" cy="33" r="26"/><path class="lu" d="M29 26a22 22 0 0 1 12-13"/><path class="go" d="M10 88h78v14H10Z"/>';
  return (
    <svg
      className="peao"
      viewBox="0 0 98 104"
      data-humor={humor}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: corpo + ROSTO[humor] }}
    />
  );
});

export const DesenhoDePeca = memo(function DesenhoDePeca(props: {
  peca: Peca;
  cor?: Cor | 'tema';
  jogo?: JogoDePecas;
}) {
  const { peca, cor = 'white', jogo = 'bloco' } = props;
  return (
    <svg
      className={`peca ${cor}`}
      viewBox="0 0 48 48"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: JOGOS[jogo][peca] }}
    />
  );
});
