import type { EventoGravado } from './eventos.ts';
import { pontos } from './partida.ts';

export type GrupoDeConquista = 'Constância' | 'Jogar' | 'Treinar' | 'Estudar';
export type Conquista = {
  id: string;
  grupo: GrupoDeConquista;
  nome: string;
  como: string;
  atual: number;
  alvo: number;
};
export type Contagens = {
  eventos: readonly EventoGravado[];
  /** Cartões que já resistem a três semanas. */
  decorados: number;
  linhasEstudadas: number;
  geniais: number;
};

const dia = (ms: number) => {
  const d = new Date(ms);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
};
const DE_ESTUDO = new Set<EventoGravado['tipo']>([
  'partida-terminada',
  'exercicio-feito',
  'corrida-terminada',
  'duelo-terminado',
  'aula-feita',
  'adivinhe-terminado',
  'momento-revisto',
]);

/** Dias com alguma atividade. A sequência atual aceita que hoje ainda não tenha começado. */
export function sequencia(eventos: readonly EventoGravado[], agora: number) {
  const dias = [
    ...new Set(eventos.filter((e) => DE_ESTUDO.has(e.tipo)).map((e) => dia(e.quando))),
  ].sort((a, b) => a - b);
  let corrida = 0;
  let melhor = 0;
  dias.forEach((d, i) => {
    corrida = i && d === (dias[i - 1] as number) + 1 ? corrida + 1 : 1;
    melhor = Math.max(melhor, corrida);
  });
  const ultimo = dias.at(-1);
  const viva = ultimo !== undefined && dia(agora) - ultimo <= 1;
  return { atual: viva ? corrida : 0, melhor, dias: dias.length };
}

export function lerConquistas(contagens: Contagens, agora: number): Conquista[] {
  const { eventos, decorados, linhasEstudadas, geniais } = contagens;
  const { melhor } = sequencia(eventos, agora);
  const partidas = eventos.filter((e) => e.tipo === 'partida-terminada');
  // Vencer de uma posição montada já ganha não vale.
  const vitorias = partidas.filter((e) => !e.outraPosicao && pontos(e.fim.resultado, e.cor) === 1);
  const mates = vitorias.filter((e) => e.fim.motivo === 'mate').length;
  const forte = Math.max(
    0,
    ...vitorias.filter((e) => e.modo === 'seria').map((e) => e.adversario.rating),
  );
  const treinos = eventos.filter((e) => e.tipo === 'exercicio-feito');
  const taticas = treinos.filter((e) => e.modo !== 'abertura' && e.modo !== 'final');
  const certas = taticas.filter((e) => e.acertou && !e.dicas).length;
  const finais = new Set(
    treinos.filter((e) => e.modo === 'final' && e.acertou).map((e) => e.exercicio),
  ).size;
  const aulas = new Set(eventos.flatMap((e) => (e.tipo === 'aula-feita' ? [e.aula] : [])));
  const teoria = [...aulas].filter((a) => !a.startsWith('partida-')).length;
  const momentos = aulas.size - teoria;
  const revistos = eventos.filter((e) => e.tipo === 'momento-revisto' && e.acertou).length;
  const marca = (modo: string) =>
    Math.max(
      0,
      ...eventos.flatMap((e) =>
        e.tipo === 'corrida-terminada' && e.modo === modo ? [e.certos] : [],
      ),
    );
  const duelos = eventos.filter(
    (e) => e.tipo === 'duelo-terminado' && e.certos > e.certosDoRival,
  ).length;
  const doDia = new Set(taticas.filter((e) => e.modo === 'dia').map((e) => e.exercicio)).size;
  let seguidas = 0;
  let maior = 0;
  for (const e of [...taticas].sort((a, b) => a.quando - b.quando)) {
    seguidas = e.acertou && !e.dicas ? seguidas + 1 : 0;
    maior = Math.max(maior, seguidas);
  }
  const lista: [GrupoDeConquista, string, string, string, number, number][] = [
    ['Constância', 'dias-3', 'Três dias seguidos', 'Jogue ou treine em 3 dias seguidos', melhor, 3],
    ['Constância', 'dias-7', 'Uma semana inteira', 'Jogue ou treine em 7 dias seguidos', melhor, 7],
    ['Constância', 'dias-30', 'Um mês inteiro', 'Jogue ou treine em 30 dias seguidos', melhor, 30],
    ['Jogar', 'partidas-10', 'Dez partidas', 'Termine 10 partidas', partidas.length, 10],
    ['Jogar', 'partidas-100', 'Cem partidas', 'Termine 100 partidas', partidas.length, 100],
    ['Jogar', 'mate-1', 'Primeiro mate', 'Vença uma partida com xeque-mate', mates, 1],
    ['Jogar', 'mate-25', 'Vinte e cinco mates', 'Vença 25 partidas com xeque-mate', mates, 25],
    [
      'Jogar',
      'forte-1200',
      'Rival de 1200',
      'Vença uma partida séria contra 1200',
      Number(forte >= 1200),
      1,
    ],
    [
      'Jogar',
      'forte-1600',
      'Rival de 1600',
      'Vença uma partida séria contra 1600',
      Number(forte >= 1600),
      1,
    ],
    [
      'Jogar',
      'forte-2000',
      'Rival de 2000',
      'Vença uma partida séria contra 2000',
      Number(forte >= 2000),
      1,
    ],
    ['Jogar', 'genial', 'Lance genial', 'Jogue um lance genial em partida analisada', geniais, 1],
    ['Treinar', 'taticas-100', 'Cem táticas', 'Acerte 100 táticas sem dica', certas, 100],
    ['Treinar', 'taticas-1000', 'Mil táticas', 'Acerte 1.000 táticas sem dica', certas, 1000],
    ['Treinar', 'seguidas-10', 'Dez sem errar', 'Acerte 10 táticas seguidas sem dica', maior, 10],
    ['Treinar', 'corrida-15', 'Corrida de 15', 'Resolva 15 em uma corrida', marca('corrida'), 15],
    [
      'Treinar',
      'sobrevivencia-25',
      'Sobrevivência de 25',
      'Resolva 25 antes do terceiro erro',
      marca('sobrevivencia'),
      25,
    ],
    [
      'Treinar',
      'casas-20',
      'Tabuleiro na cabeça',
      'Ache 20 casas em um minuto',
      marca('casas'),
      20,
    ],
    ['Treinar', 'duelos-5', 'Cinco duelos', 'Vença 5 duelos de táticas', duelos, 5],
    ['Treinar', 'dia-7', 'Sete do dia', 'Resolva o exercício do dia 7 vezes', doDia, 7],
    ['Treinar', 'decorados-50', 'Cinquenta decoradas', 'Decore 50 posições', decorados, 50],
    [
      'Treinar',
      'erros-10',
      'Lição aprendida',
      'Acerte 10 momentos decisivos ao rever',
      revistos,
      10,
    ],
    ['Estudar', 'aulas-5', 'Cinco aulas', 'Responda a 5 aulas de teoria', teoria, 5],
    ['Estudar', 'aulas-20', 'Vinte aulas', 'Responda a 20 aulas de teoria', teoria, 20],
    ['Estudar', 'finais-5', 'Cinco finais', 'Feche 5 finais sem escorregar', finais, 5],
    ['Estudar', 'finais-19', 'Dezenove finais', 'Feche 19 finais sem escorregar', finais, 19],
    ['Estudar', 'linhas-10', 'Dez linhas', 'Estude 10 linhas de abertura', linhasEstudadas, 10],
    [
      'Estudar',
      'mestres-10',
      'Olho de mestre',
      'Responda a 10 momentos das partidas comentadas',
      momentos,
      10,
    ],
  ];
  return lista.map(([grupo, id, nome, como, atual, alvo]) => ({
    grupo,
    id,
    nome,
    como,
    atual: Math.min(atual, alvo),
    alvo,
  }));
}
