import { pedeChess960 } from './embaralhada.ts';
import { FEN_INICIAL } from './regras.ts';
import type { Fim, Partida } from './partida.ts';

const escapar = (texto: string) => texto.replace(/[\\"]/g, '\\$&');

function relogioPgn(ms: number): string {
  const s = Math.floor(ms / 1000);
  const dois = (n: number) => String(n).padStart(2, '0');
  return `{ [%clk ${Math.floor(s / 3600)}:${dois(Math.floor(s / 60) % 60)}:${dois(s % 60)}] }`;
}

/** PGN no padrão internacional, para abrir em qualquer programa. */
export function paraPgn(
  partida: Partida,
  dados: {
    brancas: string;
    pretas: string;
    data: Date;
    evento: string;
    fim: Fim | null;
    /** Tempo restante de quem jogou, depois de cada lance, em ms. */
    relogios?: readonly (number | null)[];
  },
): string {
  const { data, fim } = dados;
  const dois = (n: number) => String(n).padStart(2, '0');
  const resultado = fim?.resultado ?? '*';
  const cabecalhos: [string, string][] = [
    ['Event', dados.evento],
    ['Site', '?'],
    ['Date', `${data.getFullYear()}.${dois(data.getMonth() + 1)}.${dois(data.getDate())}`],
    ['Round', '-'],
    ['White', dados.brancas],
    ['Black', dados.pretas],
    ['Result', resultado],
  ];
  if (partida.fenInicial !== FEN_INICIAL)
    cabecalhos.push(['SetUp', '1'], ['FEN', partida.fenInicial]);
  if (pedeChess960(partida.fenInicial)) cabecalhos.push(['Variant', 'Chess960']);
  if (fim?.motivo === 'tempo') cabecalhos.push(['Termination', 'time forfeit']);
  const texto: string[] = [];
  partida.lances.forEach((lance, i) => {
    const numero = partida.posicoes[i]?.fullmoves;
    if (lance.cor === 'white') texto.push(`${numero}.`);
    else if (i === 0 || dados.relogios?.[i - 1] != null) texto.push(`${numero}...`);
    texto.push(lance.san);
    const tempo = dados.relogios?.[i];
    if (tempo != null) texto.push(relogioPgn(tempo));
  });
  texto.push(resultado);
  return `${cabecalhos.map(([k, v]) => `[${k} "${escapar(v)}"]`).join('\n')}\n\n${texto.join(' ')}\n`;
}
