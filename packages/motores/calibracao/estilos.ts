/**
 * Mede o peso que cada mestre dá a ataque, trocas e peões, além do que o Maia já prevê.
 *
 *   node data/mestres.ts                              grava data/baixados/posicoes.json
 *   pnpm --filter motores exec node calibracao/estilos.ts prever 0 3   (e 1 3, 2 3)
 *   pnpm --filter motores exec node calibracao/estilos.ts ajustar
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Partida, tracosDoLance } from '@xadrez/core';
import { maiaNoNode } from '../testes/nos.ts';

const PASTA = new URL('../../../data/baixados/', import.meta.url);
const RATING = 2400;
type Pedido = { id: string; lances: string[]; conferir: boolean };
/** Por lance possível: logaritmo da chance no Maia, ataque, trocas, peões. O jogado vem primeiro. */
type Escolha = { id: string; conferir: boolean; opcoes: [number, number, number, number][] };

const [modo, parte = '0', partes = '1'] = process.argv.slice(2);
if (modo === 'prever') {
  const todos: Pedido[] = JSON.parse(readFileSync(new URL('posicoes.json', PASTA), 'utf8'));
  const meus = todos.filter((_, i) => i % Number(partes) === Number(parte));
  const maia = await maiaNoNode();
  const saida: Escolha[] = [];
  const inicio = Date.now();
  for (const { id, lances, conferir } of meus) {
    const jogado = lances.at(-1)!;
    const partida = lances.slice(0, -1).reduce((p, uci) => p.jogar(uci), Partida.nova());
    const { lances: provaveis } = await maia.prever(partida, RATING, RATING);
    const servem = provaveis.filter((l) => l.p >= 0.005);
    // Lance que o Maia nem considera não diz o peso de nada: o bot também não o faria.
    if (servem.length < 2 || !servem.some((l) => l.uci === jogado)) continue;
    servem.sort((a, b) => Number(b.uci === jogado) - Number(a.uci === jogado));
    const opcoes = servem.map((l): [number, number, number, number] => {
      const t = tracosDoLance(partida.posicao, l.uci);
      return [+Math.log(l.p).toFixed(3), t.ataque, t.trocas, t.peoes];
    });
    saida.push({ id, conferir, opcoes });
  }
  writeFileSync(new URL(`escolhas-${parte}.json`, PASTA), JSON.stringify(saida));
  console.log(`${saida.length} de ${meus.length} em ${Math.round((Date.now() - inicio) / 1000)} s`);
  process.exit(0);
}

const escolhas: Escolha[] = readdirSync(PASTA)
  .filter((f) => /^escolhas-\d+\.json$/.test(f) && existsSync(new URL(f, PASTA)))
  .flatMap((f) => JSON.parse(readFileSync(new URL(f, PASTA), 'utf8')));
type Peso = [number, number, number];
const chances = ({ opcoes }: Escolha, w: Peso) => {
  const e = opcoes.map((o) => Math.exp(o[0] + o[1] * w[0] + o[2] * w[1] + o[3] * w[2]));
  const soma = e.reduce((a, b) => a + b, 0);
  return e.map((x) => x / soma);
};
/** Máxima verossimilhança com freio em direção a `centro`: pouca partida, pouco desvio. */
function ajustar(lista: Escolha[], centro: Peso, freio: number): Peso {
  let w: Peso = [...centro];
  for (let volta = 0; volta < 300; volta++) {
    const g = [0, 0, 0];
    for (const e of lista) {
      const p = chances(e, w);
      for (const k of [0, 1, 2]) {
        const esperado = e.opcoes.reduce((s, o, i) => s + p[i]! * o[k + 1]!, 0);
        g[k]! += e.opcoes[0]![k + 1]! - esperado;
      }
    }
    w = w.map((v, k) => v + (2 / lista.length) * (g[k]! - freio * (v - centro[k]!))) as Peso;
  }
  return w;
}
const nota = (lista: Escolha[], w: Peso) =>
  lista.reduce((s, e) => s + Math.log(chances(e, w)[0]!), 0) / lista.length;

const ids = [...new Set(escolhas.map((e) => e.id))];
const medir = escolhas.filter((e) => !e.conferir);
const comum = ajustar(medir, [0, 0, 0], 0);
const pesos = new Map(
  ids.map((id) => [
    id,
    ajustar(
      medir.filter((e) => e.id === id),
      comum,
      30,
    ),
  ]),
);
const f = (n: number) => n.toFixed(2).padStart(6);
console.log('comum', comum.map(f).join(''));
console.log(
  'mestre        ataque trocas peões |    n  ganho sobre o comum (x1000), nas partidas separadas',
);
for (const id of ids) {
  const w = pesos.get(id)!;
  const separadas = escolhas.filter((e) => e.id === id && e.conferir);
  const ganho = 1000 * (nota(separadas, w) - nota(separadas, comum));
  const ordem = [...ids].sort(
    (a, b) => nota(separadas, pesos.get(b)!) - nota(separadas, pesos.get(a)!),
  );
  console.log(
    id.padEnd(12),
    w.map((v, k) => f(v - comum[k]!)).join(''),
    '|',
    String(separadas.length).padStart(4),
    ganho.toFixed(1).padStart(6),
    ` lugar ${ordem.indexOf(id) + 1}`,
  );
}
