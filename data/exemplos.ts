/**
 * Três exemplos para a aula de cada tema, dos exercícios que o app já tem.
 * Uso: node data/exemplos.ts
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fatosDaLinha, lerExercicio, Partida, TEMAS } from '../packages/core/src/index.ts';

const FATOS: Record<string, string[]> = {
  garfo: ['garfo'],
  linha: ['cravada', 'espeto'],
  descoberto: ['descoberto'],
  presa: ['presa'],
  'peca-de-graca': ['peca-solta'],
  promocao: ['promocao'],
};
const pasta = new URL('../packages/content/exercicios/', import.meta.url);
const todos = readdirSync(pasta)
  .sort((a, b) => parseInt(a) - parseInt(b))
  .flatMap((a) => readFileSync(new URL(a, pasta), 'utf8').trim().split('\n'))
  .flatMap((linha) => {
    const e = lerExercicio(linha);
    return e ? [{ linha, e }] : [];
  });

const usados = new Set<string>();
const saida: string[] = [];
for (const tema of Object.keys(TEMAS)) {
  if (tema === 'posicao-calma') continue;
  const curto = tema === 'mate-em-1' ? 2 : tema.startsWith('final') || tema === 'defesa' ? 6 : 4;
  for (const minimo of [500, 900, 1300]) {
    const achado = todos.find(({ e }) => {
      if (usados.has(e.id) || !e.temas.includes(tema) || (e.rating ?? 0) < minimo) return false;
      if (e.lances.length > curto || (tema !== 'mate-em-1' && e.lances.length < 4)) return false;
      const alvo = FATOS[tema];
      if (!alvo) return e.temas.length <= (tema.startsWith('final') ? 1 : 3);
      // O golpe tem que ser logo o primeiro lance da pessoa, e o exercício só desse assunto.
      const [primeiro, ...resto] = e.lances;
      const inicio = Partida.nova(e.fen).jogar(primeiro as string).posicao;
      const fatos = fatosDaLinha(inicio, resto).filter((f) => f.em === 0);
      return e.temas.length <= 2 && fatos.some((f) => alvo.includes(f.fato.tipo));
    });
    if (!achado) throw new Error(`Sem exemplo de ${tema} a partir de ${minimo}`);
    usados.add(achado.e.id);
    saida.push(`${tema}\t${achado.linha}`);
  }
}
writeFileSync(
  new URL('../packages/content/exemplos.tsv', import.meta.url),
  `${saida.join('\n')}\n`,
);
console.log(saida.length);
