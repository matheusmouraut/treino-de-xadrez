import { aberturasDeEstudo, FINAIS } from '@xadrez/content';
import {
  type Cor,
  FEN_INICIAL,
  HABILIDADES,
  montarMapa,
  Partida,
  sequencia,
  provasDosEventos,
  TEMAS,
} from '@xadrez/core';
import { Azulejo, PeaoProfessor } from '@xadrez/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { banco, partidaDe } from '../dados/banco.ts';
import { nomeDoRival } from '../dados/exportar.ts';
import { Miniatura } from '../tabuleiro/Tabuleiro.tsx';
import { cicloAtual, estadoDe } from '../treino/ciclos.ts';
import { proximaDoRepertorio } from '../treino/repertorio.ts';
import { exemplosDeTema } from '../treino/extras.ts';
import { POR_SESSAO, REVISAO_MAXIMA } from '../treino/dados.ts';

type Passo = {
  id: string;
  nome: string;
  porque: string;
  minutos: number;
  href: string;
  feito: boolean;
  /** Posição que aparece no destaque do dia. */
  fen: string;
  cor: Cor;
};

/** Monta o plano com o que está gravado: o que vence, o que o mapa pede e o que falta estudar. */
async function planoDeHoje(): Promise<Passo[]> {
  const agora = Date.now();
  const cedo = new Date(agora).setHours(0, 0, 0, 0);
  const [cartoes, eventos, perfil, partidas, ciclo, daPessoa] = await Promise.all([
    banco.cartoes.toArray(),
    banco.eventos.toArray(),
    banco.perfil.get('eu'),
    banco.partidas.orderBy('atualizada').reverse().toArray(),
    cicloAtual(),
    proximaDoRepertorio(),
  ]);
  const { minutosPorDia = 30, incomodos = [] } = perfil?.respostas ?? {};
  const hoje = eventos.filter((e) => e.quando >= cedo);
  const treinos = hoje.flatMap((e) => (e.tipo === 'exercicio-feito' ? [e] : []));
  const passos: Passo[] = [];

  const vencidos = cartoes.filter((c) => c.tipo !== 'final' && c.memoria.vence <= agora);
  const vencem = vencidos.length;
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
      fen: vencidos[0]?.exercicio.fen ?? FEN_INICIAL,
      cor: vencidos[0]?.exercicio.cor ?? 'white',
    });
  }

  const fraca = montarMapa(provasDosEventos(eventos), agora).find(
    (x) => x.estado === 'treinar' && x.habilidade in TEMAS,
  );
  const [amostra] = await exemplosDeTema(fraca?.habilidade ?? 'garfo');
  const taticas = treinos.filter((e) => ['misto', 'tema', 'ciclo'].includes(e.modo)).length;
  // Quem começou um ciclo escolheu a própria tática: ele entra no lugar da sugerida.
  const andamento = ciclo && estadoDe(ciclo);
  const alvo = andamento?.ativo ? ciclo?.exercicios[andamento.proxima] : undefined;
  const fechouVolta = !!andamento?.completas.some((v) => v.quando >= cedo);
  if (andamento && alvo) {
    passos.push({
      id: 'tatica',
      nome: fechouVolta ? 'Volta do ciclo' : `Ciclo, volta ${andamento.numero}`,
      porque: fechouVolta
        ? 'A próxima rende mais em outro dia.'
        : andamento.numero === 1
          ? 'A primeira volta é sem pressa.'
          : 'As mesmas posições, mais rápido que da última vez.',
      minutos: 8,
      href: '#/treinar/ciclos',
      feito: fechouVolta || taticas >= POR_SESSAO,
      fen: alvo.fen,
      cor: alvo.cor,
    });
  } else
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
      fen: amostra?.fen ?? FEN_INICIAL,
      cor: amostra?.cor ?? 'white',
    });

  const estudou = treinos.some((e) => e.modo === 'abertura' || e.modo === 'final');
  const sabidas = new Set(cartoes.map((c) => c.id));
  const feitos = new Set(
    eventos.flatMap((e) =>
      e.tipo === 'exercicio-feito' && e.modo === 'final' && e.acertou ? [e.exercicio] : [],
    ),
  );
  const final = FINAIS.find((f) => !feitos.has(`final-${f.id}`));
  // O repertório escolhido vem antes da ordem do app.
  const linha =
    daPessoa ??
    aberturasDeEstudo()
      .flatMap((a) => a.linhas.map((l) => ({ a, l })))
      .find(({ l }) => !sabidas.has(`abertura-${l.id}`));
  // Quem reclamou de uma das duas começa por ela. Senão, um dia de cada.
  const querFinal = incomodos.includes('finais')
    ? !incomodos.includes('aberturas') || new Date(agora).getDate() % 2 === 0
    : !incomodos.includes('aberturas') && new Date(agora).getDate() % 2 === 0;
  const rever = cartoes
    .filter((c) => c.tipo === 'final' && c.memoria.vence <= agora)
    .sort((a, b) => a.memoria.vence - b.memoria.vence)
    .flatMap((c) => FINAIS.find((f) => `final-${f.id}` === c.id) ?? [])[0];
  if (rever) {
    passos.push({
      id: 'estudo',
      nome: `Refazer: ${rever.nome.toLowerCase()}`,
      porque: 'Você já jogou este final. Veja se ainda sai de memória.',
      minutos: 4,
      href: `#/estudar/final/${rever.id}`,
      feito: false,
      fen: rever.fen,
      cor: rever.cor,
    });
  } else if (final && (querFinal || !linha)) {
    passos.push({
      id: 'estudo',
      nome: `Final: ${final.nome.toLowerCase()}`,
      porque: 'Veja como se faz e depois jogue contra o Stockfish.',
      minutos: 6,
      href: `#/licao/final/${final.id}`,
      feito: estudou,
      fen: final.fen,
      cor: final.cor,
    });
  } else if (linha) {
    passos.push({
      id: 'estudo',
      nome: `${linha.a.nome}: ${linha.l.nome}`,
      porque: 'Entenda cada lance e depois repita de memória.',
      minutos: 4,
      href: `#/estudar/linha/${linha.l.id}`,
      feito: estudou,
      fen: Partida.deLances(linha.l.lances).fen,
      cor: linha.a.cor,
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
      fen: aberta ? partidaDe(aberta).fen : FEN_INICIAL,
      cor: aberta?.cor ?? 'white',
    });
  }
  return passos;
}

export function Hoje() {
  const passos = useLiveQuery(planoDeHoje, []);
  const dias = useLiveQuery(
    async () => sequencia(await banco.eventos.toArray(), Date.now()).atual,
    [],
  );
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
            {!!dias && dias > 1 && ` Você está há ${dias} dias seguidos no xadrez.`}
          </p>
        </header>
        <ol className="passos">
          {passos.map((p) => {
            const agora = p === proximo;
            return (
              <li key={p.id} data-estado={p.feito ? 'feito' : agora ? 'agora' : 'falta'}>
                <a href={p.href}>
                  {agora ? <Miniatura fen={p.fen} orientacao={p.cor} /> : <i aria-hidden="true" />}
                  <span>
                    <b>{p.nome}</b>
                    <span>{p.porque}</span>
                    {agora && <span className="b forte">Começar, {p.minutos} min</span>}
                  </span>
                  {!agora && (
                    <span className="tempo">{p.feito ? 'Feito' : `${p.minutos} min`}</span>
                  )}
                </a>
              </li>
            );
          })}
        </ol>
        <a className="porta" href="#/treinar/dia">
          <span>
            <b>Exercício do dia</b>
            <span>Uma posição, igual para todo mundo.</span>
          </span>
          <span className="b">Abrir</span>
        </a>
      </div>
    </div>
  );
}
