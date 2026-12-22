import { aberturasDeEstudo, FINAIS } from '@xadrez/content';
import { HABILIDADES, montarMapa, provasDosEventos, TEMAS } from '@xadrez/core';
import { Azulejo, PeaoProfessor } from '@xadrez/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { banco } from '../dados/banco.ts';
import { nomeDoRival } from '../dados/exportar.ts';
import { POR_SESSAO, REVISAO_MAXIMA } from '../treino/dados.ts';

type Passo = {
  id: string;
  nome: string;
  porque: string;
  minutos: number;
  href: string;
  feito: boolean;
};

/** Monta o plano com o que está gravado: o que vence, o que o mapa pede e o que falta estudar. */
async function planoDeHoje(): Promise<Passo[]> {
  const agora = Date.now();
  const cedo = new Date(agora).setHours(0, 0, 0, 0);
  const [cartoes, eventos, perfil, partidas] = await Promise.all([
    banco.cartoes.toArray(),
    banco.eventos.toArray(),
    banco.perfil.get('eu'),
    banco.partidas.orderBy('atualizada').reverse().toArray(),
  ]);
  const { minutosPorDia = 30, incomodos = [] } = perfil?.respostas ?? {};
  const hoje = eventos.filter((e) => e.quando >= cedo);
  const treinos = hoje.flatMap((e) => (e.tipo === 'exercicio-feito' ? [e] : []));
  const passos: Passo[] = [];

  const vencem = cartoes.filter((c) => c.memoria.vence <= agora).length;
  const reviu = treinos.some((e) => e.modo === 'revisao' || e.modo === 'erros');
  if (vencem || reviu) {
    const n = Math.min(vencem, REVISAO_MAXIMA);
    passos.push({
      id: 'revisao',
      nome: vencem ? `Rever ${n} ${n === 1 ? 'posição' : 'posições'}` : 'Revisão do dia',
      porque: vencem ? 'Está na hora de lembrar, antes de esquecer.' : 'Nada mais vence agora.',
      minutos: Math.max(1, Math.round(n / 2)),
      href: '#/treinar/revisao',
      feito: !vencem,
    });
  }

  const fraca = montarMapa(provasDosEventos(eventos), agora).find(
    (x) => x.estado === 'treinar' && x.habilidade in TEMAS,
  );
  const taticas = treinos.filter((e) => e.modo === 'misto' || e.modo === 'tema').length;
  passos.push({
    id: 'tatica',
    nome: fraca
      ? `Treinar ${HABILIDADES[fraca.habilidade].nome.toLowerCase()}`
      : 'Tática misturada',
    porque: fraca
      ? 'É o que mais falhou nas suas partidas e treinos.'
      : 'Dez posições no seu nível, sem dizer o tema.',
    minutos: 8,
    href: `#/treinar/${fraca ? fraca.habilidade : 'misto'}`,
    feito: taticas >= POR_SESSAO,
  });

  const estudou = treinos.some((e) => e.modo === 'abertura' || e.modo === 'final');
  const sabidas = new Set(cartoes.map((c) => c.id));
  const feitos = new Set(
    eventos.flatMap((e) =>
      e.tipo === 'exercicio-feito' && e.modo === 'final' && e.acertou ? [e.exercicio] : [],
    ),
  );
  const final = FINAIS.find((f) => !feitos.has(`final-${f.id}`));
  const linha = aberturasDeEstudo()
    .flatMap((a) => a.linhas.map((l) => ({ a, l })))
    .find(({ l }) => !sabidas.has(`abertura-${l.id}`));
  // Quem reclamou de uma das duas começa por ela. Senão, um dia de cada.
  const querFinal = incomodos.includes('finais')
    ? !incomodos.includes('aberturas') || new Date(agora).getDate() % 2 === 0
    : !incomodos.includes('aberturas') && new Date(agora).getDate() % 2 === 0;
  if (final && (querFinal || !linha)) {
    passos.push({
      id: 'estudo',
      nome: `Final: ${final.nome.toLowerCase()}`,
      porque: 'Uma ideia curta e a prática contra o Stockfish.',
      minutos: 6,
      href: `#/estudar/final/${final.id}`,
      feito: estudou,
    });
  } else if (linha) {
    passos.push({
      id: 'estudo',
      nome: `${linha.a.nome}: ${linha.l.nome}`,
      porque: 'Siga a seta uma vez e depois repita de memória.',
      minutos: 4,
      href: `#/estudar/linha/${linha.l.id}`,
      feito: estudou,
    });
  }

  const aberta = partidas.find((p) => !p.fim);
  const jogou = hoje.some((e) => e.tipo === 'partida-terminada');
  if (aberta || minutosPorDia > 15 || jogou) {
    passos.push({
      id: 'jogo',
      nome: aberta ? `Continuar contra ${nomeDoRival(aberta)}` : 'Uma partida com o professor',
      porque: aberta ? 'Está parada no seu lance.' : 'Use no jogo o que acabou de treinar.',
      minutos: 15,
      href: aberta ? `#/partida/${aberta.id}` : '#/jogar',
      feito: jogou && !aberta,
    });
  }
  return passos;
}

export function Hoje() {
  const passos = useLiveQuery(planoDeHoje, []);
  if (!passos) return <p className="pagina">Abrindo</p>;
  const proximo = passos.find((p) => !p.feito);
  const falta = passos.filter((p) => !p.feito).reduce((n, p) => n + p.minutos, 0);
  return (
    <div className="hoje">
      <div className="faixa" aria-hidden="true">
        <Azulejo tipo="rei" colunas={14} linhas={3} />
        <PeaoProfessor humor={proximo ? 'normal' : 'contente'} />
      </div>
      <div className="pagina">
        <header>
          <h1>Hoje</h1>
          <p>
            {proximo
              ? `${passos.length} passos, cerca de ${falta} minutos.`
              : 'O plano de hoje está completo. O que vier agora é extra.'}
          </p>
        </header>
        <ol className="passos">
          {passos.map((p) => (
            <li key={p.id} data-estado={p.feito ? 'feito' : p === proximo ? 'agora' : 'falta'}>
              <a href={p.href}>
                <i aria-hidden="true" />
                <span>
                  <b>{p.nome}</b>
                  <span className="suave">{p.porque}</span>
                </span>
                <span className="tempo">{p.feito ? 'Feito' : `${p.minutos} min`}</span>
              </a>
            </li>
          ))}
        </ol>
        {proximo && (
          <a className="b forte" href={proximo.href}>
            Começar
          </a>
        )}
      </div>
    </div>
  );
}
