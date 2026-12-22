/**
 * Torneio entre os bots. Uso: pnpm --filter motores calibrar [partidas por confronto] [arquivo]
 * Grava o resultado bruto em JSON. O texto de docs/calibracao.md parte dele.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { dirname } from 'node:path';
import { Worker } from 'node:worker_threads';
import type { Confronto, Jogador, Placar } from './jogar.ts';

const porConfronto = Number(process.argv[2] ?? 60);
const saida = process.argv[3] ?? 'calibracao/resultado.json';
const etapa = process.argv[4] ?? 'escala';

const bot = (rating: number): Jogador => ({ nome: `bot ${rating}`, rating });
const ancora = (rating: number): Jogador => ({ nome: `âncora ${rating}`, rating, ancora: true });

function pares(): [Jogador, Jogador][] {
  if (etapa === 'personagens') {
    // Cada personagem contra o bot neutro do mesmo rating, para medir o efeito do estilo.
    const quem: [string, number][] = [
      ['tico', 600], ['celeste', 700], ['juca', 900], ['iara', 1000], ['otavio', 1100],
      ['dalva', 1200], ['raul', 1300], ['milton', 1500], ['yasmin', 1600], ['ivo', 1800],
      ['lourdes', 1900], ['cassia', 1700],
    ]; // prettier-ignore
    return quem.map(([personagem, rating]) => [
      { nome: `${personagem} ${rating}`, rating, personagem },
      bot(rating),
    ]);
  }
  if (etapa === 'temperatura') {
    // Forças medidas na etapa "escala", com a tabela ainda em 1 para 1.
    const medidos: Jogador[] = [
      { ...bot(400), motor: { tipo: 'maia', rating: 400, temperatura: 1 }, fixo: 682 },
      { ...ancora(1320), fixo: 1365 },
      { ...ancora(1600), fixo: 1739 },
      { ...ancora(1900), fixo: 1856 },
      { ...ancora(2200), fixo: 2059 },
    ];
    const testar = (rating: number, temperatura: number): Jogador => ({
      nome: `maia ${rating} t${temperatura}`,
      rating,
      motor: { tipo: 'maia', rating, temperatura },
    });
    const [fraco, a1320, a1600, a1900, a2200] = medidos as [
      Jogador,
      Jogador,
      Jogador,
      Jogador,
      Jogador,
    ];
    return [
      ...[0, 200].map((r) => [testar(r, 1), fraco] as [Jogador, Jogador]),
      ...[1400].flatMap((r) => [
        [testar(r, 0.7), a1320] as [Jogador, Jogador],
        [testar(r, 0.7), a1600] as [Jogador, Jogador],
      ]),
      ...[1800, 2200, 2600].flatMap((r) =>
        [0.7, 0.45, 0.2].flatMap((temperatura) =>
          [a1600, a1900, a2200].map((a) => [testar(r, temperatura), a] as [Jogador, Jogador]),
        ),
      ),
    ];
  }
  const bots = [400, 500, 600, 800, 1000, 1200, 1400, 1600, 1800, 2000, 2200].map(bot);
  const fortes = [2300, 2500, 2800].map(bot);
  const ancoras = [1320, 1600, 1900, 2200].map(ancora);
  const lista: [Jogador, Jogador][] = [];
  const vizinhos = (grupo: Jogador[], distancia: number) =>
    grupo.forEach((a, i) => {
      for (const b of grupo.slice(i + 1, i + 1 + distancia)) lista.push([a, b]);
    });
  vizinhos(bots, 2);
  vizinhos([...ancoras, ...fortes], 2);
  for (const a of [...ancoras, ...fortes.slice(0, 1)]) {
    for (const b of bots.filter((x) => Math.abs(x.rating - a.rating) <= 250)) lista.push([a, b]);
  }
  return lista;
}

const fila: Confronto[] = Array.from({ length: porConfronto }, (_, i) =>
  pares().map(([a, b]) => (i % 2 ? { brancas: a, pretas: b } : { brancas: b, pretas: a })),
).flat();
const total = fila.length;
const placares: Placar[] = [];
const inicio = Date.now();

// Deixa parte dos núcleos livre para o resto da máquina.
const trabalhadores = Math.max(1, Math.floor(availableParallelism() * 0.6));
await Promise.all(
  Array.from({ length: trabalhadores }, () => {
    const trabalhador = new Worker(new URL('./jogar.ts', import.meta.url));
    return new Promise<void>((resolver, rejeitar) => {
      const proximo = () => {
        const confronto = fila.shift();
        if (confronto) return trabalhador.postMessage(confronto);
        resolver();
        void trabalhador.terminate();
      };
      trabalhador.on('error', rejeitar);
      trabalhador.on('message', (placar: Placar) => {
        placares.push(placar);
        if (placares.length % 100 === 0) {
          const minutos = ((Date.now() - inicio) / 60_000).toFixed(1);
          console.log(`${placares.length} de ${total} partidas em ${minutos} min`);
        }
        proximo();
      });
      proximo();
    });
  }),
);

// Elo por máxima verossimilhança (Bradley-Terry, empate vale meio).
const nomes = [...new Set(placares.flatMap((p) => [p.brancas.nome, p.pretas.nome]))];
const jogadores = nomes.map(
  (nome) => placares.flatMap((p) => [p.brancas, p.pretas]).find((j) => j.nome === nome) as Jogador,
);

function ajustar(partidas: Placar[]): number[] {
  const indice = new Map(nomes.map((nome, i) => [nome, i]));
  const jogos = partidas.map((p) => ({
    a: indice.get(p.brancas.nome) as number,
    b: indice.get(p.pretas.nome) as number,
    s: p.pontosBrancas,
  }));
  const elo = jogadores.map((j) => j.fixo ?? j.rating);
  const k = Math.LN10 / 400;
  for (let volta = 0; volta < 400; volta++) {
    const passo = elo.map((e, i) => ({ g: (jogadores[i]!.rating - e) * 1e-6, h: 1e-6 }));
    for (const { a, b, s } of jogos) {
      const e = 1 / (1 + Math.exp(-k * (elo[a]! - elo[b]!)));
      const g = k * (s - e);
      const h = k * k * e * (1 - e);
      passo[a]!.g += g;
      passo[b]!.g -= g;
      passo[a]!.h += h;
      passo[b]!.h += h;
    }
    passo.forEach(({ g, h }, i) => {
      if (jogadores[i]!.fixo === undefined) {
        elo[i]! += Math.max(-50, Math.min(50, (0.7 * g) / h));
      }
    });
  }
  const fixos = jogadores.flatMap((j, i) =>
    j.ancora && j.fixo === undefined ? [j.rating - elo[i]!] : [],
  );
  const desvio = fixos.length ? fixos.reduce((x, y) => x + y, 0) / fixos.length : 0;
  return elo.map((e) => e + desvio);
}

const centro = ajustar(placares);
const amostras = Array.from({ length: 100 }, () =>
  ajustar(placares.map(() => placares[Math.floor(Math.random() * placares.length)]!)),
);
const tabela = nomes.map((nome, i) => {
  const valores = amostras.map((a) => a[i]!).sort((x, y) => x - y);
  return {
    nome,
    rating: jogadores[i]!.rating,
    medido: Math.round(centro[i]!),
    de: Math.round(valores[2]!),
    ate: Math.round(valores[97]!),
    partidas: placares.filter((p) => p.brancas.nome === nome || p.pretas.nome === nome).length,
  };
});
tabela.sort((a, b) => a.rating - b.rating);
console.table(tabela);

const confrontos = new Map<string, { pontos: number; partidas: number }>();
for (const p of placares) {
  const invertido = p.brancas.nome > p.pretas.nome;
  const chave = [p.brancas.nome, p.pretas.nome].sort().join(' x ');
  const c = confrontos.get(chave) ?? { pontos: 0, partidas: 0 };
  c.pontos += invertido ? 1 - p.pontosBrancas : p.pontosBrancas;
  c.partidas++;
  confrontos.set(chave, c);
}
const motivos: Record<string, number> = {};
for (const p of placares) motivos[p.motivo] = (motivos[p.motivo] ?? 0) + 1;
console.log(
  motivos,
  Object.fromEntries([...confrontos].map(([k, c]) => [k, `${c.pontos}/${c.partidas}`])),
);
await mkdir(dirname(saida), { recursive: true });
await writeFile(
  saida,
  `${JSON.stringify({ quando: new Date().toISOString(), partidas: total, motivos, tabela, confrontos: Object.fromEntries(confrontos) }, null, 2)}\n`,
);
