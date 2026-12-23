/** Gera os livros da biblioteca. Uso: node data/livros/importar.ts */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parse } from 'yaml';
import type { FichaDoLivro, Livro, SecaoDoLivro } from '../../packages/content/src/livros.ts';
import { lerHtml } from './ler-html.ts';
import { type Ajustes, montarLivro } from './montar.ts';
import { conferirFicha, montarSecoes } from './ficha.ts';
import { traduzirLivro } from './traduzir.ts';

const aqui = (caminho: string) => new URL(caminho, import.meta.url);
const ler = (caminho: string) => readFileSync(aqui(caminho), 'utf8');

const estante: { ficha: FichaDoLivro; secoes: SecaoDoLivro[] }[] = [];
const catalogo = parse(ler('catalogo.yaml')) as Record<string, unknown>[];
for (const entrada of catalogo) {
  const { arquivo, ...ficha } = conferirFicha(entrada, new Date().getFullYear());
  const origem = `../baixados/${arquivo}`;
  if (!existsSync(aqui(origem)))
    throw new Error(`Baixe ${ficha.origem} em data/baixados/${arquivo} antes de importar.`);
  const pasta = `./${ficha.id}`;
  const avisos: string[] = [];
  const { ajustes } = (await import(`${pasta}/ajustes.ts`)) as { ajustes: Ajustes };
  const montado = montarLivro(
    lerHtml(ler(origem)),
    ler(`${pasta}/diagramas.txt`).trim().split('\n'),
    ajustes,
    (a) => avisos.push(a),
  );
  writeFileSync(aqui('../baixados/previa.json'), JSON.stringify(montado));
  const linhas = readdirSync(aqui(`${pasta}/pt`))
    .sort()
    .flatMap((f) => ler(`${pasta}/pt/${f}`).trim().split('\n'));
  const notas = new Map(
    ler(`${pasta}/notas.txt`)
      .trim()
      .split('\n')
      .map((l) => {
        const [numero = '', ...texto] = l.split(' ');
        return [Number(numero.slice(1)), texto.join(' ')] as const;
      }),
  );
  const { arvores, blocos } = traduzirLivro(montado.arvores, montado.blocos, linhas, notas, (a) =>
    avisos.push(a),
  );
  // Lances que o motor reprovou, conferidos por packages/motores/calibracao.
  const piora = new Set(ler(`${pasta}/piora.txt`).trim().split('\n'));
  for (const ramo of arvores) {
    const caminhos: string[][] = [];
    ramo.nos.forEach(([pai, uci]) => caminhos.push([...(caminhos[pai] ?? []), uci]));
    const piores = caminhos.flatMap((c, no) =>
      piora.has(`${ramo.fen}|${c.join(' ')}`) ? [no] : [],
    );
    if (piores.length) ramo.piora = piores;
  }
  const secoes: SecaoDoLivro[] = montarSecoes(blocos);
  const livro: Livro = { ficha: ficha as FichaDoLivro, secoes, arvores, blocos };
  writeFileSync(aqui(`../../packages/content/src/livros/${ficha.id}.json`), JSON.stringify(livro));
  estante.push({ ficha: livro.ficha, secoes });
  console.log(avisos.join('\n'));
  console.log(
    `${ficha.titulo}: ${secoes.length} seções, ${blocos.length} blocos, ${avisos.length} avisos`,
  );
}
writeFileSync(
  aqui('../../packages/content/src/livros/indice.json'),
  `${JSON.stringify(estante, null, 1)}\n`,
);
