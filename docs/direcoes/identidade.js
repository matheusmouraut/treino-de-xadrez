// Identidade: peças em bloco, peão professor, azulejos e temas.
PECAS.bloco = {
  p: '<path d="M18.500 22h11c0 8 5 9 6 15h-23c1-6 6-7 6-15Z"/><circle cx="24" cy="14.500" r="7.800"/><path d="M10 37h28v6H10Z"/>',
  n: '<path d="M14.500 37c0-8 3.500-11 8-15.500L12.500 25 9 18 19.500 9V4l6 3.500C35 9 39 18.500 36 37Z"/><path d="M10 37h28v6H10Z"/><path class="d" d="M29 13.500c3.500 4 4.300 9.500 3.500 17"/><circle class="o" cx="20.500" cy="14.500" r="1.700"/>',
  b: '<path d="M19 26h10c.5 6 4 7 5 11H14c1-4 4.500-5 5-11Z"/><path d="M24 4c9.500 7 11 15.500 5.500 22h-11C13 19.500 14.500 11 24 4Z"/><path d="M10 37h28v6H10Z"/><path class="d" d="m24.500 18.500 5.500-6.500"/>',
  r: '<path d="M16 20h16v17H16Z"/><path d="M11 7h7v4.500h3V7h6v4.500h3V7h7v13H11Z"/><path d="M10 37h28v6H10Z"/><path class="d" d="M16 26h16"/>',
  q: '<path d="M14.500 27h19L36 37H12Z"/><path d="m8 11 8 6.500L18.500 6 24 15l5.500-9L32 17.500 40 11l-6.500 16h-19Z"/><path d="M10 37h28v6H10Z"/><path class="d" d="M15.500 27h17"/>',
  k: '<path d="M16 27h16l3 10H13Z"/><path d="M21.700 2h4.600v3.700H30v4.200h-3.700V14h-4.600V9.900H18V5.700h3.700Z"/><path d="M24 16c3.500-5.500 14.500-4 14.500 3.500 0 4-3 6-6.500 7.500H16c-3.500-1.500-6.500-3.500-6.500-7.500C9.500 12 20.500 10.500 24 16Z"/><path d="M10 37h28v6H10Z"/><path class="d" d="M24 17v9.500"/>',
};

// O professor é um peão. A expressão muda com o momento da partida.
window.PEAO = (humor = 'normal') => {
  const olho = (x, y, dx = 0, dy = 0, r = 6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x + dx}" cy="${y + dy}" r="${r * 0.52}" fill="#15181f"/>`;
  const arco = (x, y, c) => `<path d="M${x - 5} ${y}q5 ${c} 10 0"/>`;
  const rosto = {
    normal: `${olho(39, 33, 1.500, -1.500)}${olho(59, 33, 1.500, -1.500)}<g class="tr"><path d="M44 45q5 3.500 10 0"/></g>`,
    pensando: `${olho(39, 33, 2, -3)}${olho(59, 33, 2, -3)}<g class="tr"><path d="M33 22l11-2M54 23l11 2M45 46h9"/></g>`,
    alerta: `${olho(38, 32, 0, 0, 7.500)}${olho(60, 32, 0, 0, 7.500)}<g class="tr"><path d="M31 19l10-3M67 19l-10-3"/></g><ellipse cx="49" cy="47" rx="3.500" ry="4.500" fill="#15181f"/>`,
    contente: `<g class="tr">${arco(39, 34, -8)}${arco(59, 34, -8)}<path d="M41 42q8 9 16 0"/></g>`,
    quieto: `<g class="tr">${arco(39, 32, 6)}${arco(59, 32, 6)}<path d="M45 45h8"/></g>`,
  }[humor];
  return `<svg class="peao" viewBox="0 0 98 104" data-humor="${humor}" aria-hidden="true"><path class="co" d="M35 56h28c0 16 13 18 17 32H18c4-14 17-16 17-32Z"/><path class="go" d="M27 54h44v9H27Z"/><circle class="co" cx="49" cy="33" r="26"/><path class="lu" d="M29 26a22 22 0 0 1 12-13" /><path class="go" d="M10 88h78v14H10Z"/>${rosto}</svg>`;
};

// Azulejos: cada padrão vem do jeito de uma peça andar. Quatro cores do tema, giros fixos por posição.
const LADRILHO = {
  rei: '<path class="z2" d="M0 0h40a40 40 0 0 1-40 40Z"/><path class="z3" d="M0 0h26a26 26 0 0 1-26 26Z"/><path class="z1" d="M0 0h12a12 12 0 0 1-12 12Z"/>',
  cavalo: '<path class="z2" d="M0 0h14v26h26v14H0Z"/><path class="z3" d="M26 0h14v14H26Z"/>',
  bispo: '<path class="z2" d="M0 0 40 40H0Z"/><path class="z3" d="M40 0v20L20 0Z"/><path class="z4" d="M0 40V26l14 14Z"/>',
  torre: '<path class="z2" d="M13 0h14v40H13Z"/><path class="z3" d="M0 13h13v14H0Z"/><path class="z4" d="M27 13h13v14H27Z"/>',
  peao: '<path class="z2" d="M0 20 20 0l20 20v20L20 20 0 40Z"/><path class="z3" d="M8 40l12-12 12 12Z"/>',
  dama: '<path class="z2" d="M0 0q40 0 40 40Q0 40 0 0Z"/><path class="z3" d="M40 0v14A14 14 0 0 1 26 0Z"/><path class="z4" d="M0 40V26a14 14 0 0 1 14 14Z"/>',
};
window.AZULEJO = (tipo, colunas, linhas) => {
  let s = '';
  for (let y = 0; y < linhas; y++) for (let x = 0; x < colunas; x++) {
    const g = ((x * 7 + y * 5 + ((x * y) % 3) * 3 + ((x ^ y) & 3)) % 4) * 90;
    s += `<g transform="translate(${x * 40} ${y * 40}) rotate(${g} 20 20)"><path class="z${(x + y) % 5 === 0 ? 4 : 1}" d="M0 0h40.500v40.500H0Z"/>${LADRILHO[tipo]}</g>`;
  }
  return `<svg class="azulejo" viewBox="0 0 ${colunas * 40} ${linhas * 40}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${s}</svg>`;
};

window.TEMAS = { noite: 'Noite', azulejo: 'Azulejo', barro: 'Barro', ipe: 'Ipê', jabuticaba: 'Jabuticaba', contraste: 'Contraste' };
