/**
 * Conta o que os jogadores do Lichess fazem em cada posição de abertura, por faixa de rating.
 * Nenhuma partida sai daqui: só contagens.
 *
 * Antes: baixe o começo de um mês de https://database.lichess.org/ (licença CC0), por exemplo:
 *
 *   curl -r 0-99999999 -o data/baixados/explorador.pgn.zst \
 *     https://database.lichess.org/standard/lichess_db_standard_rated_2026-11.pgn.zst
 *   node data/explorador.ts
 */
import { statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chaveDaPosicao } from '../packages/content/src/nomes.ts';
import type { LancesDosJogadores } from '../packages/content/src/jogadores.ts';
import { Partida } from '../packages/core/src/index.ts';
import { ler } from './ler-zst.ts';

const ARQUIVO = fileURLToPath(new URL('./baixados/explorador.pgn.zst', import.meta.url));
const MES = '2026-11';
/** Começo de cada faixa. Ratings do Lichess. */
const FAIXAS = [0, 1200, 1800];
const MEIOS_LANCES = 20;
/** Um caminho com menos partidas não é seguido, e uma posição com menos não é publicada. */
const NO_CAMINHO = 5;
const NA_POSICAO = 40;
const NO_LANCE = 5;

type Jogo = { sans: string[]; faixa: number; fim: number };

async function lerJogos() {
  const jogos: Jogo[] = [];
  let h: Record<string, string> = {};
  for await (const linha of ler(ARQUIVO)) {
    if (linha.startsWith('[')) {
      const c = /^\[(\w+) "(.*)"\]$/.exec(linha);
      if (c?.[1] === 'Event') h = {};
      if (c) h[c[1] as string] = c[2] as string;
      continue;
    }
    // Sem bala: ali o relógio decide mais que a abertura.
    if (!linha.startsWith('1.') || !/ (Rapid|Blitz|Classical) /.test(`${h.Event} `)) continue;
    const [a, b] = [Number(h.WhiteElo), Number(h.BlackElo)];
    if (!a || !b || Math.abs(a - b) > 200 || h.WhiteTitle === 'BOT' || h.BlackTitle === 'BOT')
      continue;
    const fim = ['1-0', '1/2-1/2', '0-1'].indexOf(h.Result ?? '');
    if (fim < 0) continue;
    // O começo da linha basta: poupa limpar a partida inteira.
    const sans = linha
      .slice(0, 1600)
      .replace(/\{[^}]*(\}|$)/g, ' ')
      .split(/\s+/)
      .filter((t) => /^[a-hKQRBNO]/.test(t))
      .slice(0, MEIOS_LANCES)
      .map((t) => t.replace(/[?!]+$/, ''));
    jogos.push({ sans, faixa: FAIXAS.findLastIndex((f) => (a + b) / 2 >= f), fim });
  }
  return jogos;
}

const zeros = () => FAIXAS.flatMap(() => [0, 0, 0]);
const soma = (n: readonly number[]) => n.reduce((s, v) => s + v, 0);
const posicoes = new Map<string, Map<string, number[]>>();

/** Junta caminhos diferentes que chegam à mesma posição. */
function contar(partida: Partida, jogos: Jogo[], passo: number) {
  const chave = chaveDaPosicao(partida.fen);
  const daqui = posicoes.get(chave) ?? new Map<string, number[]>();
  posicoes.set(chave, daqui);
  for (const [san, grupo] of Map.groupBy(jogos, (j) => j.sans[passo])) {
    if (!san) continue;
    const depois = partida.jogarSan(san);
    const uci = depois.ucis.at(-1) as string;
    const contas = daqui.get(uci) ?? zeros();
    for (const { faixa, fim } of grupo) {
      const onde = faixa * 3 + fim;
      contas[onde] = (contas[onde] ?? 0) + 1;
    }
    daqui.set(uci, contas);
    if (grupo.length >= NO_CAMINHO && passo + 1 < MEIOS_LANCES) contar(depois, grupo, passo + 1);
  }
}

const jogos = await lerJogos();
contar(Partida.nova(), jogos, 0);

const saida: LancesDosJogadores = {
  mes: MES,
  partidas: FAIXAS.map((_, i) => jogos.filter((j) => j.faixa === i).length),
  faixas: FAIXAS,
  posicoes: {},
};
for (const [chave, lances] of posicoes) {
  const totais = FAIXAS.map((_, f) =>
    soma([...lances.values()].map((c) => soma(c.slice(f * 3, f * 3 + 3)))),
  );
  if (soma(totais) < NA_POSICAO) continue;
  saida.posicoes[chave] = [
    totais,
    ...[...lances]
      .filter(([, c]) => soma(c) >= NO_LANCE)
      .sort(([, a], [, b]) => soma(b) - soma(a))
      .map(([uci, c]): [string, ...number[]] => [uci, ...c]),
  ];
}
const destino = fileURLToPath(
  new URL('../packages/content/src/lances-dos-jogadores.json', import.meta.url),
);
writeFileSync(destino, JSON.stringify(saida) + '\n');
console.log(
  saida.partidas,
  Object.keys(saida.posicoes).length,
  'posições',
  statSync(destino).size,
  'bytes',
);
