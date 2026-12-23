import {
  atualizarForca,
  type Exercicio,
  type EventoGravado,
  exercicioDoDia,
  type Forca,
  forcaInicial,
  habilidadesDe,
  lancesDaPessoa,
  lerExercicio,
  type Sondada,
} from '@xadrez/core';
import { memoriaNova, rever } from '@xadrez/srs';
import { banco, type Cartao, forcaEm, gravarEvento } from '../dados/banco.ts';
import { calmas } from './extras.ts';

export type ModoDeTreino = Extract<EventoGravado, { tipo: 'exercicio-feito' }>['modo'];
export type Resultado = { acertou: boolean; dicas: number; ms: number };

export const POR_SESSAO = 10;
const CALMAS_NO_MISTO = 2;
/** Quantos cartões vencidos entram em uma sessão. O resto fica para depois, sem castigo. */
export const REVISAO_MAXIMA = 20;

const arquivos = import.meta.glob<string>('../../../../packages/content/exercicios/*.tsv', {
  query: '?url',
  import: 'default',
});
const lidos = new Map<number, Promise<Exercicio[]>>();

function faixa(rating: number): Promise<Exercicio[]> {
  const pronta = lidos.get(rating);
  if (pronta) return pronta;
  const abrir = arquivos[`../../../../packages/content/exercicios/${rating}.tsv`];
  if (!abrir) return Promise.resolve([]);
  const lendo = abrir()
    .then((url) => fetch(url))
    .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`Faixa ${rating}: ${r.status}`))))
    .then((texto) => texto.split('\n').flatMap((l) => lerExercicio(l) ?? []));
  // Falha de rede não fica guardada: a próxima tentativa busca de novo.
  lendo.catch(() => lidos.delete(rating));
  lidos.set(rating, lendo);
  return lendo;
}

/** Força em tática, separada da força de jogo. Começa pelo palpite da conversa. */
export async function forcaTatica(): Promise<Forca> {
  const gravada = await banco.tatica.get('eu');
  if (gravada) return gravada;
  const jogo = await forcaEm('sem relógio');
  return forcaInicial(Math.min(2000, Math.max(500, jogo.rating)), 300);
}

const embaralhar = <T>(lista: T[]): T[] => {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j] as T, copia[i] as T];
  }
  return copia;
};

const jaFeitos = async () =>
  new Set(
    (await banco.eventos.where('tipo').equals('exercicio-feito').toArray()).map((e) =>
      e.tipo === 'exercicio-feito' ? e.exercicio : '',
    ),
  );

/** Exercícios perto da força da pessoa, sem repetir o que ela já fez. */
export async function escolher(tema: string | null, quantos = POR_SESSAO): Promise<Exercicio[]> {
  const { rating } = await forcaTatica();
  const alvo = rating - (tema ? 0 : 50);
  const base = Math.min(2700, Math.max(400, Math.floor(alvo / 100) * 100));
  const feitos = await jaFeitos();
  if (tema === 'posicao-calma') return escolherCalmas(rating, feitos, quantos);
  // Sem saber se há golpe, a pessoa precisa olhar de verdade.
  const semNada = tema ? [] : await escolherCalmas(rating, feitos, CALMAS_NO_MISTO);
  const taticas = quantos - semNada.length;
  const achados: Exercicio[] = [];
  // Abre as faixas vizinhas só se a do meio não bastar.
  for (const passo of [0, -100, 100, -200, 200, 300, -300]) {
    const deles = await faixa(base + passo);
    achados.push(
      ...embaralhar(
        deles.filter((e) => !feitos.has(e.id) && (!tema || e.temas.includes(tema))),
      ).slice(0, taticas),
    );
    if (achados.length >= taticas) break;
  }
  return embaralhar([...achados.slice(0, taticas), ...semNada]);
}

/** Uma posição nova da habilidade, a mais perto possível da dificuldade pedida. */
export async function escolherParaSondagem(
  habilidade: Sondada,
  rating: number,
): Promise<Exercicio | null> {
  const feitos = await jaFeitos();
  if (habilidade === 'posicao-calma') {
    const [calma] = await escolherCalmas(rating, feitos, 1);
    return calma ? { ...calma, rating: calma.nivel } : null;
  }
  const base = Math.min(2700, Math.max(400, Math.floor(rating / 100) * 100));
  const ordem = Array.from({ length: 24 }, (_, i) => 400 + i * 100).sort(
    (a, b) => Math.abs(a - base) - Math.abs(b - base),
  );
  for (const nota of ordem) {
    const servem = (await faixa(nota)).filter(
      (e) => e.temas.includes(habilidade) && !feitos.has(e.id),
    );
    if (servem.length) return embaralhar(servem)[0] ?? null;
  }
  return null;
}

/** Conjunto de um ciclo: táticas novas das três faixas até a força da pessoa, em partes iguais. */
export async function escolherParaCiclo(quantos: number): Promise<Exercicio[]> {
  const { rating } = await forcaTatica();
  const topo = Math.min(2700, Math.max(600, Math.floor(rating / 100) * 100));
  const [faixas, feitos] = await Promise.all([
    Promise.all([-200, -100, 0].map((p) => faixa(topo + p))),
    jaFeitos(),
  ]);
  const porFaixa = Math.ceil(quantos / faixas.length);
  const achados = faixas.flatMap((f) =>
    embaralhar(f.filter((e) => !feitos.has(e.id))).slice(0, porFaixa),
  );
  return embaralhar(achados).slice(0, quantos);
}

/** Doze por faixa, do fácil ao difícil, começando abaixo da força da pessoa. */
export async function escolherSubindo(): Promise<Exercicio[]> {
  const { rating } = await forcaTatica();
  const comeco = Math.min(2100, Math.max(400, Math.floor(rating / 100) * 100 - 300));
  const faixas = await Promise.all([0, 200, 300, 400, 500, 600].map((p) => faixa(comeco + p)));
  return faixas.flatMap((f) => embaralhar(f).slice(0, 12));
}

/** A posição marcada para a data, "2026-12-23". */
export async function doDia(data: string): Promise<Exercicio | null> {
  const marcado = exercicioDoDia(data);
  if (!marcado) return null;
  const lista = await faixa(marcado.faixa);
  return lista[marcado.indice(lista.length)] ?? null;
}

/** Posições sem nada para ganhar, as mais próximas da força da pessoa entre as que ela não fez. */
async function escolherCalmas(rating: number, feitos: Set<string>, quantas: number) {
  const perto = (await calmas())
    .filter((e) => !feitos.has(e.id))
    .sort((a, b) => Math.abs(a.nivel - rating) - Math.abs(b.nivel - rating));
  return embaralhar(perto.slice(0, quantas * 3)).slice(0, quantas);
}

/** Posições que a sessão de revisão resolve. Final volta em tela própria, contra o Stockfish. */
export const vencidos = (agora: number) =>
  banco.cartoes
    .where('memoria.vence')
    .belowOrEqual(agora)
    .and((c) => c.tipo !== 'final');

/** Cria o cartão se ainda não existir. */
export async function guardarCartao(
  tipo: Cartao['tipo'],
  exercicio: Exercicio,
  vence = Date.now(),
) {
  if (await banco.cartoes.get(exercicio.id)) return;
  await banco.cartoes.add({
    id: exercicio.id,
    tipo,
    exercicio,
    memoria: { ...memoriaNova(Date.now()), vence },
    criado: Date.now(),
  });
}

const DEZ_MINUTOS = 600_000;

/** Grava o que aconteceu: evento para o mapa, força em tática e agenda da revisão. */
export async function concluir(
  exercicio: Exercicio,
  resultado: Resultado,
  modo: ModoDeTreino,
  sondada?: Sondada,
) {
  const agora = Date.now();
  const { acertou, dicas, ms } = resultado;
  await gravarEvento({
    tipo: 'exercicio-feito',
    exercicio: exercicio.id,
    habilidades: habilidadesDe(exercicio.temas),
    modo,
    acertou,
    dicas,
    ms,
    rating: exercicio.rating,
    ...(sondada && { sondada }),
  });
  const cartao = await banco.cartoes.get(exercicio.id);
  if (cartao) {
    const lances = lancesDaPessoa(exercicio);
    await banco.cartoes.put({
      ...cartao,
      memoria: rever(cartao.memoria, { acertou, dicas, ms, lances }, agora),
    });
  } else if (modo === 'final') {
    // Final jogado até o fim volta depois, com ou sem escorregão.
    await banco.cartoes.add({
      id: exercicio.id,
      tipo: 'final',
      exercicio,
      memoria: rever(memoriaNova(agora), { acertou, dicas, ms, lances: 1 }, agora),
      criado: agora,
    });
  } else if (!acertou && ['misto', 'tema', 'corrida', 'ciclo', 'dia', 'sondagem'].includes(modo)) {
    // Errou uma tática: ela volta na revisão.
    await guardarCartao('tatica', exercicio, agora + DEZ_MINUTOS);
  }
  if (exercicio.rating !== null && (modo === 'misto' || modo === 'tema')) {
    const forca = await forcaTatica();
    const pontos = acertou ? (dicas ? 0.5 : 1) : 0;
    const nova = atualizarForca(forca, [{ rating: exercicio.rating, desvio: 80, pontos }]);
    await banco.tatica.put({ ...nova, id: 'eu' });
  }
}
