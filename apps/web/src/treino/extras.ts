import { type Exercicio, lerExercicio, linhaEmPortugues, Partida } from '@xadrez/core';

/** `mates.tsv` e `calmas.tsv` vão junto com o app e funcionam sem internet. */
export async function matesDoPadrao(padrao: string): Promise<Exercicio[]> {
  const { default: texto } = await import('../../../../packages/content/mates.tsv?raw');
  return texto.split('\n').flatMap((linha) => {
    if (!linha.startsWith(`${padrao}\t`)) return [];
    return lerExercicio(linha.slice(padrao.length + 1)) ?? [];
  });
}

/** A posição final do exercício do meio, para a miniatura da galeria. */
export async function exemplosDeMate(): Promise<
  Map<string, { fen: string; cor: Exercicio['cor'] }>
> {
  const { default: texto } = await import('../../../../packages/content/mates.tsv?raw');
  const exemplos = new Map<string, { fen: string; cor: Exercicio['cor'] }>();
  for (const linha of texto.trim().split('\n')) {
    const [padrao = ''] = linha.split('\t');
    if (exemplos.has(padrao)) continue;
    const e = lerExercicio(linha.slice(padrao.length + 1));
    if (e) exemplos.set(padrao, { fen: Partida.deLances(e.lances, e.fen).fen, cor: e.cor });
  }
  return exemplos;
}

/** Posições equilibradas em que alguém errou de verdade. Vale qualquer lance seguro. */
export async function calmas(): Promise<
  (Exercicio & { nivel: number; erro: string; golpe: string })[]
> {
  const { default: texto } = await import('../../../../packages/content/calmas.tsv?raw');
  return texto
    .trim()
    .split('\n')
    .map((linha) => {
      const [id, fen, melhor, nivel, erro, golpe] = linha.split('\t') as [
        string,
        string,
        string,
        string,
        string,
        string,
      ];
      const [jogado, resposta] = linhaEmPortugues(Partida.nova(fen).posicao, [erro, golpe]);
      return {
        id: `calma-${id}`,
        fen,
        lances: [melhor],
        cor: fen.split(' ')[1] === 'w' ? ('white' as const) : ('black' as const),
        temas: ['posicao-calma', 'prever-golpe'],
        rating: null,
        explicacao: `Aqui não há nada para ganhar. Na partida, jogaram ${jogado}, que permite ${resposta}.`,
        aceitaOutro: true,
        nivel: Number(nivel),
        erro,
        golpe,
      };
    });
}

/** Três exemplos por tema, do mais fácil ao mais difícil, em que o golpe tem o nome do tema. */
export async function exemplosDeTema(tema: string): Promise<Exercicio[]> {
  const { default: texto } = await import('../../../../packages/content/exemplos.tsv?raw');
  return texto.split('\n').flatMap((linha) => {
    if (!linha.startsWith(`${tema}\t`)) return [];
    return lerExercicio(linha.slice(tema.length + 1)) ?? [];
  });
}
