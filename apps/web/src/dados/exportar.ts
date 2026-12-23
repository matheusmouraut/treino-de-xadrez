import { personagemPorId } from '@xadrez/content';
import { categoria, paraPgn } from '@xadrez/core';
import { banco, partidaDe, type Registro } from './banco.ts';

export const nomeDoRival = (registro: Pick<Registro, 'personagem' | 'rating' | 'fora'>) =>
  registro.fora
    ? `${registro.fora.rival} ${registro.rating || ''}`.trim()
    : `${personagemPorId(registro.personagem)?.nome ?? 'Bot'} ${registro.rating}`;

export function pgnDe(registro: Registro): string {
  const rival = `${nomeDoRival(registro)}${registro.fora ? '' : ' (bot)'}`;
  const euDeBrancas = registro.cor === 'white';
  return paraPgn(partidaDe(registro), {
    brancas: euDeBrancas ? 'Eu' : rival,
    pretas: euDeBrancas ? rival : 'Eu',
    data: new Date(registro.inicio),
    evento:
      registro.fora?.site === 'amigo'
        ? 'Partida por link'
        : registro.fora
          ? registro.fora.site
          : `Treino, ${categoria(registro.ritmo)}`,
    fim: registro.fim,
    relogios: registro.relogios,
  });
}

export function baixar(nome: string, conteudo: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const link = document.createElement('a');
  link.href = url;
  link.download = nome;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function exportarPgn() {
  const partidas = await banco.partidas.orderBy('atualizada').toArray();
  baixar('partidas.pgn', partidas.map(pgnDe).join('\n'), 'application/x-chess-pgn');
}

export async function exportarTudo() {
  const [
    partidas,
    eventos,
    forcas,
    perfil,
    cartoes,
    tatica,
    ciclos,
    repertorio,
    linhas,
    leituras,
    marcas,
  ] = await Promise.all([
    banco.partidas.toArray(),
    banco.eventos.toArray(),
    banco.forcas.toArray(),
    banco.perfil.toArray(),
    banco.cartoes.toArray(),
    banco.tatica.toArray(),
    banco.ciclos.toArray(),
    banco.repertorio.toArray(),
    banco.linhas.toArray(),
    banco.leituras.toArray(),
    banco.marcas.toArray(),
  ]);
  const dados = {
    formato: 1,
    exportado: new Date().toISOString(),
    partidas,
    eventos,
    forcas,
    perfil,
    cartoes,
    tatica,
    ciclos,
    repertorio,
    linhas,
    leituras,
    marcas,
  };
  baixar('treino-de-xadrez.json', JSON.stringify(dados, null, 2), 'application/json');
}
