/**
 * Mede o estilo dos mestres e dos amadores. Nenhuma partida sai daqui: só contagens e médias.
 *
 * Antes: baixe em `data/baixados/mestres/<Nome>/` os arquivos de https://www.pgnmentor.com/players/
 * e, em `data/baixados/lichess.pgn.zst`, o começo de um mês de https://database.lichess.org/.
 *
 *   node data/mestres.ts
 */
/* eslint-disable @typescript-eslint/no-non-null-assertion -- script local: índice e lista andam juntos */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { parsePgn } from 'chessops/pgn';
import {
  type Diferencas,
  comparar,
  type Medidas,
  medirPartida,
  Partida,
  type Perfil,
  resumir,
  TRACOS,
} from '../packages/core/src/index.ts';
import { type LivroDeNomes, reconhecerAbertura } from '../packages/content/src/nomes.ts';
import { ler } from './ler-zst.ts';

const PASTA = new URL('./baixados/', import.meta.url);
const ARQUIVOS: Record<string, string> = {
  kasparov: 'Kasparov',
  karpov: 'Karpov',
  fischer: 'Fischer',
  tal: 'Tal',
  capablanca: 'Capablanca',
  polgar: 'PolgarJ',
  mecking: 'Mecking',
  alekhine: 'Alekhine',
  petrosian: 'Petrosian',
  spassky: 'Spassky',
  botvinnik: 'Botvinnik',
  nimzowitsch: 'Nimzowitsch',
  lasker: 'Lasker',
  steinitz: 'Steinitz',
  morphy: 'Morphy',
};
const SOBRENOME: Record<string, string> = { PolgarJ: 'polgar' };
/** Basta para medir, e segura o tempo de quem tem milhares de partidas. */
const MAXIMO = 1000;
const LANCES_DE_ABERTURA = 12;

/** Sorteio com semente: a mesma medida sai igual toda vez. */
function semente(n: number) {
  return () => {
    n = (n + 0x6d2b79f5) | 0;
    let t = Math.imul(n ^ (n >>> 15), 1 | n);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function embaralhar<T>(lista: T[], acaso: () => number): T[] {
  for (let i = lista.length - 1; i > 0; i--) {
    const j = Math.floor(acaso() * (i + 1));
    [lista[i], lista[j]] = [lista[j]!, lista[i]!];
  }
  return lista;
}
function jogar(sans: string[]): Partida | null {
  try {
    return sans.reduce((p, san) => p.jogarSan(san), Partida.nova());
  } catch {
    return null;
  }
}

const NOMES: LivroDeNomes = JSON.parse(
  readFileSync(new URL('../packages/content/src/nomes-de-aberturas.json', import.meta.url), 'utf8'),
);
type Medida = { nome: string | null; cor: 'white' | 'black'; lances: string[]; medidas: Medidas };
function doMestre(arquivo: string): Medida[] {
  const pasta = new URL(`mestres/${arquivo}/`, PASTA);
  const texto = readdirSync(pasta)
    .filter((f) => f.endsWith('.pgn'))
    .map((f) => readFileSync(new URL(f, pasta), 'latin1'))
    .join('\n\n');
  const nome = SOBRENOME[arquivo] ?? arquivo.toLowerCase();
  const vistas = new Set<string>();
  const jogos = parsePgn(texto).flatMap((jogo) => {
    const h = jogo.headers;
    // Partida com vantagem de peça ou posição montada não mostra o repertório.
    if (h.get('FEN') || h.get('SetUp')) return [];
    const sans = [...jogo.moves.mainline()].map((m) => m.san);
    const chave = sans.join(' ');
    if (vistas.has(chave)) return [];
    vistas.add(chave);
    const brancas = h.get('White')?.toLowerCase().startsWith(nome);
    const pretas = h.get('Black')?.toLowerCase().startsWith(nome);
    if (brancas === pretas) return [];
    return [{ cor: brancas ? ('white' as const) : ('black' as const), sans }];
  });
  const saida: Medida[] = [];
  for (const { cor, sans } of embaralhar(jogos, semente(7))) {
    if (saida.length >= MAXIMO) break;
    const partida = jogar(sans);
    const medidas = partida && medirPartida(partida, cor);
    if (medidas)
      saida.push({
        nome: reconhecerAbertura(partida, NOMES).nome,
        cor,
        medidas,
        lances: partida.lances.map((l) => l.uci),
      });
  }
  return saida;
}

const FAIXAS = [800, 1200, 1600, 2000] as const;
async function amadores() {
  const porFaixa = FAIXAS.map((): Medidas[] => []);
  let h: Record<string, string> = {};
  for await (const linha of ler(
    new URL('lichess.pgn.zst', PASTA).pathname.replace(/^\/(\w:)/, '$1'),
  )) {
    const c = /^\[(\w+) "(.*)"\]$/.exec(linha);
    if (c) {
      if (c[1] === 'Event') h = {};
      h[c[1]!] = c[2]!;
      continue;
    }
    if (!linha.startsWith('1.') || !/Rapid|Blitz|Classical/.test(h.Event ?? '')) continue;
    const rating = (Number(h.WhiteElo) + Number(h.BlackElo)) / 2;
    if (Math.abs(Number(h.WhiteElo) - Number(h.BlackElo)) > 200) continue;
    const i = FAIXAS.findLastIndex((f) => rating >= f);
    const onde = porFaixa[i];
    if (!onde || onde.length >= MAXIMO * 2) continue;
    const sans = linha
      .replace(/\{[^}]*\}/g, ' ')
      .split(/\s+/)
      .filter((t) => /^[a-hKQRBNO]/.test(t))
      .map((t) => t.replace(/[?!]+$/, ''));
    const partida = jogar(sans);
    const medidas = partida && medirPartida(partida, onde.length % 2 ? 'black' : 'white');
    if (medidas) onde.push(medidas);
    if (porFaixa.every((f) => f.length >= MAXIMO * 2)) break;
  }
  return porFaixa;
}

/** Média de médias: quem tem mais partidas não puxa o grupo. */
function media(perfis: Perfil[]): Perfil {
  const m = (f: (p: Perfil) => number) => perfis.reduce((s, p) => s + f(p), 0) / perfis.length;
  return Object.fromEntries(
    TRACOS.map((t) => [
      t,
      { media: m((p) => p[t].media), desvio: m((p) => p[t].desvio), n: perfis.length },
    ]),
  ) as Perfil;
}

const cru: Record<string, Medida[]> = {};
for (const [id, arquivo] of Object.entries(ARQUIVOS)) cru[id] = doMestre(arquivo);
const ids = Object.keys(cru);

// 80% para medir, 20% só para conferir.
const medir = (id: string) => cru[id]!.filter((_, i) => i % 5 !== 0);
const conferir = (id: string) => cru[id]!.filter((_, i) => i % 5 === 0);
const perfis = Object.fromEntries(ids.map((id) => [id, resumir(medir(id).map((m) => m.medidas))]));
const base = media(Object.values(perfis));
const diferencas = Object.fromEntries(ids.map((id) => [id, comparar(perfis[id]!, base)]));

const distancia = (a: Diferencas, b: Diferencas) =>
  Math.sqrt(TRACOS.reduce((s, t) => s + (a[t] - b[t]) ** 2, 0));
console.log(
  'mestre'.padEnd(12),
  'n'.padStart(5),
  TRACOS.map((t) => t.slice(0, 7).padStart(8)).join(''),
);
for (const id of ids)
  console.log(
    id.padEnd(12),
    String(cru[id]!.length).padStart(5),
    TRACOS.map((t) => diferencas[id]![t].toFixed(2).padStart(8)).join(''),
  );

// As partidas separadas parecem mais com o próprio mestre do que com os outros?
for (const id of ids) {
  const d = comparar(resumir(conferir(id).map((m) => m.medidas)), base);
  const ordem = [...ids].sort(
    (a, b) => distancia(d, diferencas[a]!) - distancia(d, diferencas[b]!),
  );
  const acaso = semente(3);
  let blocos = 0;
  const VEZES = 200;
  for (let v = 0; v < VEZES; v++) {
    const vinte = embaralhar([...conferir(id)], acaso).slice(0, 20);
    const e = comparar(resumir(vinte.map((m) => m.medidas)), base);
    const perto = [...ids].sort(
      (a, b) => distancia(e, diferencas[a]!) - distancia(e, diferencas[b]!),
    );
    if (perto.slice(0, 3).includes(id)) blocos++;
  }
  console.log(
    id.padEnd(12),
    `lugar ${ordem.indexOf(id) + 1}`,
    ordem.slice(0, 3).join(' '),
    `| com 20 partidas, entre os três: ${Math.round((100 * blocos) / VEZES)}%`,
  );
}

const faixas = (await amadores()).map((m, i) => ({
  de: FAIXAS[i],
  n: m.length,
  perfil: resumir(m),
}));
console.log(faixas.map((f) => `${f.de}: ${f.n}`).join(', '));
for (const f of faixas)
  console.log(
    String(f.de).padEnd(18),
    TRACOS.map((t) => f.perfil[t].media.toFixed(2).padStart(8)).join(''),
  );
console.log('mestres'.padEnd(18), TRACOS.map((t) => base[t].media.toFixed(2).padStart(8)).join(''));

const curto = (p: Perfil) =>
  Object.fromEntries(
    TRACOS.map((t) => [t, [+p[t].media.toFixed(3), +p[t].desvio.toFixed(3), p[t].n]]),
  );

/** Continuações com a contagem de cada uma, enquanto houver partidas bastantes. */
function abertura(jogos: Medida[], minimo: number) {
  const contas = new Map<string, number>();
  for (const { lances } of jogos)
    for (let i = 1; i <= LANCES_DE_ABERTURA; i++) {
      const k = lances.slice(0, i).join(' ');
      contas.set(k, (contas.get(k) ?? 0) + 1);
    }
  const fica = [...contas].filter(([, n]) => n >= minimo);
  const chaves = new Set(fica.map(([k]) => k.slice(0, k.lastIndexOf(' '))));
  // Só as pontas: o que vem antes é prefixo delas. A contagem de cada ponto é somada na leitura.
  return fica.filter(([k]) => !chaves.has(k)).sort(([, a], [, b]) => b - a);
}
/** As cinco aberturas mais jogadas, sem a variante, com o número de partidas. */
function maisJogadas(jogos: Medida[]) {
  const contas = new Map<string, number>();
  for (const { nome } of jogos) {
    const familia = nome?.split(/[:,]/)[0];
    if (familia) contas.set(familia, (contas.get(familia) ?? 0) + 1);
  }
  return [...contas].sort(([, a], [, b]) => b - a).slice(0, 5);
}
writeFileSync(
  new URL('../packages/content/src/estilos.json', import.meta.url),
  JSON.stringify({
    base: curto(base),
    mestres: Object.fromEntries(
      ids.map((id) => [
        id,
        {
          partidas: cru[id]!.length,
          cores: {
            brancas: cru[id]!.filter((m) => m.cor === 'white').length,
            pretas: cru[id]!.filter((m) => m.cor === 'black').length,
          },
          perfil: curto(resumir(cru[id]!.map((m) => m.medidas))),
          nomes: {
            brancas: maisJogadas(cru[id]!.filter((m) => m.cor === 'white')),
            pretas: maisJogadas(cru[id]!.filter((m) => m.cor === 'black')),
          },
          aberturas: {
            brancas: abertura(
              cru[id]!.filter((m) => m.cor === 'white'),
              4,
            ),
            pretas: abertura(
              cru[id]!.filter((m) => m.cor === 'black'),
              4,
            ),
          },
        },
      ]),
    ),
    amadores: faixas.map((f) => ({ de: f.de, perfil: curto(f.perfil) })),
  }) + '\n',
);

// Posições para medir a escolha de lances em `packages/motores/calibracao/estilos.ts`.
const POSICOES = 1500;
const sorteio = semente(11);
const posicoes = ids.flatMap((id) => {
  const jogos = cru[id]!;
  const porJogo = Math.ceil(POSICOES / jogos.length);
  return embaralhar(
    jogos.flatMap(({ cor, lances }, i) => {
      const minhas = lances
        .map((_, k) => k)
        .filter((k) => k >= 16 && k < 80 && (k % 2 === 0) === (cor === 'white'));
      return embaralhar(minhas, sorteio)
        .slice(0, porJogo)
        .map((k) => ({ id, conferir: i % 5 === 0, lances: lances.slice(0, k + 1) }));
    }),
    sorteio,
  ).slice(0, POSICOES);
});
writeFileSync(new URL('posicoes.json', PASTA), JSON.stringify(embaralhar(posicoes, sorteio)));
console.log(`${posicoes.length} posições`);
