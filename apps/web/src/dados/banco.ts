import type { Livro } from '@xadrez/content';
import {
  atualizarForca,
  type Avaliacao,
  categoria,
  type Categoria,
  type Cor,
  type Evento,
  type EventoGravado,
  type Exercicio,
  type Fim,
  type Forca,
  forcaInicial,
  palpiteInicial,
  Partida,
  pontos,
  type Prova,
  type Respostas,
  type Ritmo,
  type Site,
  type TabelaDaConta,
} from '@xadrez/core';
import type { Memoria, Volta } from '@xadrez/srs';
import { Dexie, type EntityTable, type Table } from 'dexie';
import { CHAVE_DO_LICHESS } from '../lichess/acesso.ts';
import { CHAVE_DA_SESSAO, SERVIDOR } from '../pessoas/configuracao.ts';

/** Só a séria conta para a força. Nas outras dá para voltar lances. */
export type Modo = 'seria' | 'livre' | 'professor';

/** Uma partida gravada. As posições não são guardadas: saem dos lances. */
export type Registro = {
  id: string;
  personagem: string;
  rating: number;
  cor: Cor;
  ritmo: Ritmo | null;
  modo: Modo;
  lances: string[];
  /** Tempo que restava a quem jogou, depois de cada lance. Vazio sem relógio. */
  relogios: number[];
  /** Tempo gasto em cada lance, em ms. */
  gastos: number[];
  /** Tempo de cada lado na última gravação. */
  restante: Record<Cor, number> | null;
  voltados: number;
  /** Só no modo com professor. */
  dicas?: number;
  planos?: { lance: number; plano: string }[];
  inicio: number;
  atualizada: number;
  fim: Fim | null;
  /** Jogada em outro site. `personagem` fica vazio e `rating` é o do rival, ou zero. */
  fora?: { site: Site; rival: string };
  /** FEN de onde a partida começou, quando não é a posição normal. */
  inicial?: string;
  simultanea?: { grupo: string; mesa: number };
};

type Perfil = { chave: 'eu'; respostas: Respostas; respondido: number };
type ForcaGravada = Forca & { categoria: Categoria };

/** O que o motor disse de cada posição. Classes e comentários são refeitos ao abrir. */
export type AnaliseGravada = { partidaId: string; avaliacoes: Avaliacao[]; quando: number };

/** Uma posição para decorar. Guarda o exercício inteiro: a revisão funciona sem internet. */
export type Cartao = {
  id: string;
  tipo: 'tatica' | 'erro' | 'abertura' | 'final' | 'livro';
  exercicio: Exercicio;
  memoria: Memoria;
  criado: number;
};

/** Conjunto repetido em voltas. Guarda os exercícios inteiros, para seguir sem internet. */
export type Ciclo = {
  id: string;
  criado: number;
  exercicios: Exercicio[];
  voltas: Volta[];
  /** A pessoa parou antes da última volta. */
  encerrado?: boolean;
};

/** Uma abertura que a pessoa escolheu jogar. O lado vem da própria abertura. */
export type Escolhida = { abertura: string; quando: number };

/** Uma linha montada pela pessoa. Termina sempre em lance dela. */
export type LinhaPropria = {
  id: string;
  cor: Cor;
  nome: string;
  lances: string[];
  /** O que ela quer lembrar ao chegar ao fim. */
  anotacao: string;
  criada: number;
};

/** Onde a pessoa parou em cada livro. */
export type Leitura = {
  livro: string;
  secao: string;
  bloco: number;
  /** Seções lidas até o fim. */
  lidas: string[];
  quando: number;
};

/** Parágrafo marcado. Guarda o texto: continua legível se o livro mudar. */
export type Marca = {
  id: string;
  livro: string;
  secao: string;
  bloco: number;
  texto: string;
  nota: string;
  criada: number;
};

/** Arquivo que a pessoa abriu. Fica só neste aparelho. */
export type MeuLivro = {
  id: string;
  titulo: string;
  formato: 'pgn' | 'epub' | 'pdf';
  criado: number;
  conteudo: Pick<Livro, 'secoes' | 'arvores' | 'blocos'>;
};

/** O que o servidor tem de cada registro, para saber o que mudou aqui. Resumo nulo é apagado. */
export type Conhecido = {
  tabela: TabelaDaConta;
  chave: string;
  ordem: number;
  resumo: string | null;
};
/** De quem são os dados deste aparelho e até onde ele já recebeu. */
export type Conta = {
  id: 'eu';
  usuario: string;
  ordem: number;
  quando?: number;
  /** Registros grandes demais para subir. */
  grandes?: number;
};

export const banco = new Dexie('xadrez') as Dexie & {
  partidas: EntityTable<Registro, 'id'>;
  eventos: EntityTable<EventoGravado, 'id'>;
  forcas: EntityTable<ForcaGravada, 'categoria'>;
  perfil: EntityTable<Perfil, 'chave'>;
  analises: EntityTable<AnaliseGravada, 'partidaId'>;
  cartoes: EntityTable<Cartao, 'id'>;
  ciclos: EntityTable<Ciclo, 'id'>;
  repertorio: EntityTable<Escolhida, 'abertura'>;
  linhas: EntityTable<LinhaPropria, 'id'>;
  tatica: EntityTable<Forca & { id: 'eu' }, 'id'>;
  leituras: EntityTable<Leitura, 'livro'>;
  marcas: EntityTable<Marca, 'id'>;
  meusLivros: EntityTable<MeuLivro, 'id'>;
  conhecidos: Table<Conhecido, [string, string]>;
  conta: EntityTable<Conta, 'id'>;
};
banco.version(1).stores({
  partidas: 'id, atualizada',
  eventos: 'id, quando, tipo',
  forcas: 'categoria',
  perfil: 'chave',
});

banco.version(2).stores({ analises: 'partidaId' });
banco.version(3).stores({ cartoes: 'id, memoria.vence, tipo', tatica: 'id' });
banco.version(4).stores({ ciclos: 'id, criado' });
banco.version(5).stores({ repertorio: 'abertura' });
banco.version(6).stores({ linhas: 'id' });
banco.version(7).stores({ leituras: 'livro, quando', marcas: 'id, livro', meusLivros: 'id' });
banco.version(8).stores({ conhecidos: '[tabela+chave]', conta: 'id' });

const DESVIO_DO_BOT = 60;

export function gravarEvento(evento: Evento) {
  return banco.eventos.add({
    ...evento,
    id: crypto.randomUUID(),
    versao: 1,
    quando: Date.now(),
  });
}

/** Uma vez por partida: abrir a revisão de novo não soma provas. */
/** Versão do evento de análise que também grava os erros como exercícios. */
export const COM_ERROS = 2;

export function guardarProvas(partidaId: string, provas: Prova[]) {
  const evento: EventoGravado = {
    tipo: 'partida-analisada',
    partidaId,
    provas,
    id: `analise-${partidaId}`,
    versao: COM_ERROS,
    quando: Date.now(),
  };
  return banco.eventos.put(evento);
}

export const responder = (respostas: Respostas) =>
  banco.transaction('rw', banco.perfil, banco.eventos, async () => {
    await banco.perfil.put({ chave: 'eu', respostas, respondido: Date.now() });
    await gravarEvento({ tipo: 'conversa-inicial', respostas });
  });

/** Força no ritmo pedido. Sem partidas nele, usa a de outro ritmo ou o palpite da conversa. */
export async function forcaEm(tipo: Categoria): Promise<Forca> {
  const propria = await banco.forcas.get(tipo);
  if (propria) return propria;
  const outras = await banco.forcas.toArray();
  const maisJogada = outras.sort((a, b) => b.partidas - a.partidas)[0];
  if (maisJogada) return forcaInicial(maisJogada.rating, 250);
  const perfil = await banco.perfil.get('eu');
  const { rating, desvio } = palpiteInicial(perfil?.respostas ?? {});
  return forcaInicial(rating, desvio);
}

export const salvarPartida = (registro: Registro) => banco.partidas.put(registro);
export const apagarPartida = (id: string) =>
  banco.transaction('rw', banco.partidas, banco.analises, async () => {
    await Promise.all([banco.partidas.delete(id), banco.analises.delete(id)]);
  });

/** Fecha a partida, grava o evento e, se for séria, atualiza a força. Tudo ou nada. */
export const terminarPartida = (registro: Registro, fim: Fim) =>
  banco.transaction('rw', [banco.partidas, banco.eventos, banco.forcas, banco.perfil], async () => {
    const gravada = await banco.partidas.get(registro.id);
    if (gravada?.fim) return;
    await banco.partidas.put({ ...registro, fim, atualizada: Date.now() });
    await gravarEvento({
      tipo: 'partida-terminada',
      partidaId: registro.id,
      cor: registro.cor,
      ritmo: registro.ritmo,
      modo: registro.modo,
      adversario: { personagem: registro.personagem, rating: registro.rating },
      fim,
      lances: registro.lances.length,
      lancesVoltados: registro.voltados,
      dicas: registro.dicas ?? 0,
      ...(registro.inicial && { outraPosicao: true }),
    });
    if (registro.modo !== 'seria') return;
    const tipo = categoria(registro.ritmo);
    const nova = atualizarForca(await forcaEm(tipo), [
      {
        rating: registro.rating,
        desvio: DESVIO_DO_BOT,
        pontos: pontos(fim.resultado, registro.cor),
      },
    ]);
    await banco.forcas.put({ ...nova, categoria: tipo });
  });

export const partidaDe = (registro: Registro): Partida =>
  Partida.deLances(registro.lances, registro.inicial);

export async function apagarTudo() {
  // Sai da conta junto: senão a próxima conversa com o servidor traria tudo de volta.
  if (typeof localStorage !== 'undefined') {
    if (SERVIDOR) localStorage.removeItem(CHAVE_DA_SESSAO);
    localStorage.removeItem(CHAVE_DO_LICHESS);
  }
  await banco.delete();
  await banco.open();
}
