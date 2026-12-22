/**
 * Posições sem nada para ganhar: o momento antes do erro que gerou um exercício do Lichess (CC0).
 * O Stockfish confirma que a posição está equilibrada, que há mais de um lance bom e que o lance da
 * partida perde de verdade.
 * Uso: node data/calmas.ts <lichess_db_puzzle.csv.zst>
 */
import { writeFile } from 'node:fs/promises';
import { chance, lerUci, Partida } from '../packages/core/src/index.ts';
import { conectarStockfish } from '../packages/motores/src/index.ts';
import { ler } from './ler-zst.ts';
import { fork } from 'node:child_process';
import { stockfishNoNode } from '../packages/motores/testes/nos.ts';

type Candidata = { id: string; fen: string; erro: string; golpe: string; rating: number };
const PROCESSOS = 8;
const POR_FAIXA = 50;
const FAIXAS = Array.from({ length: 16 }, (_, i) => 600 + i * 100);

if (process.send) {
  const motor = await conectarStockfish(stockfishNoNode());
  const ver = (partida: Partida, nos: number) =>
    motor.analisar({
      fenInicial: partida.fenInicial,
      lances: partida.ucis,
      linhas: 3,
      tetoMs: 6000,
      nos,
      profundidade: 30,
    });
  const julgar = async (c: Candidata): Promise<string | null> => {
    const antes = Partida.nova(c.fen);
    const [a, , terceiro] = await ver(antes, 500_000);
    if (!a?.lances[0] || !terceiro) return null;
    const topo = chance(a.nota);
    if (topo < 40 || topo > 62 || topo - chance(terceiro.nota) > 4) return null;
    const { to } = lerUci(antes.posicao, a.lances[0]);
    if (antes.posicao.board.occupied.has(to) || antes.jogar(a.lances[0]).posicao.isCheck())
      return null;
    const [d] = await ver(antes.jogar(c.erro), 300_000);
    if (!d || topo - (100 - chance(d.nota)) < 20) return null;
    return [c.id, c.fen, a.lances[0], c.rating, c.erro, c.golpe].join('\t');
  };
  process.on('message', (c: Candidata) => {
    void julgar(c).then((texto) => process.send?.({ rating: c.rating, texto }));
  });
  process.send('pronto');
} else {
  const origem = process.argv[2];
  if (!origem) throw new Error('Informe o arquivo lichess_db_puzzle.csv.zst');
  const filas = new Map<number, Candidata[]>(FAIXAS.map((f) => [f, []]));
  for await (const linha of ler(origem)) {
    const [id, fen, lances, rating, desvio, popularidade, vezes] = linha.split(',');
    const fila = filas.get(Math.floor(Number(rating) / 100) * 100);
    if (!id || !fen || !lances || !fila || fila.length >= 600) continue;
    if (Number(desvio) > 100 || Number(popularidade) < 85 || Number(vezes) < 200) continue;
    const pecas = (fen.split(' ')[0] ?? '').replace(/[^a-z]/gi, '').length;
    if (Number(fen.split(' ')[5]) < 8 || pecas < 12) continue;
    if (Partida.nova(fen).posicao.isCheck()) continue;
    const [erro = '', golpe = ''] = lances.split(' ');
    fila.push({ id, fen, erro, golpe, rating: Number(rating) });
  }
  const prontas = new Map<number, string[]>(FAIXAS.map((f) => [f, []]));
  const proxima = () => {
    const [faixa] = FAIXAS.filter(
      (f) => (prontas.get(f)?.length ?? 0) < POR_FAIXA && filas.get(f)?.length,
    ).sort((a, b) => (prontas.get(a)?.length ?? 0) - (prontas.get(b)?.length ?? 0));
    return faixa === undefined ? undefined : filas.get(faixa)?.shift();
  };
  await Promise.all(
    Array.from(
      { length: PROCESSOS },
      () =>
        new Promise<void>((pronto) => {
          const filho = fork(import.meta.filename);
          filho.on('exit', () => pronto());
          filho.on('message', (m: 'pronto' | { rating: number; texto: string | null }) => {
            if (m !== 'pronto' && m.texto)
              prontas.get(Math.floor(m.rating / 100) * 100)?.push(m.texto);
            const c = proxima();
            if (c) filho.send(c);
            else filho.kill();
          });
        }),
    ),
  );
  const saida = [...prontas.values()].flatMap((l) => l.slice(0, POR_FAIXA));
  await writeFile(
    new URL('../packages/content/calmas.tsv', import.meta.url),
    `${saida.join('\n')}\n`,
  );
  console.log('total', saida.length);
}
