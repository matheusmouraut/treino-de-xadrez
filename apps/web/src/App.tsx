import { DesenhoDePeca } from '@xadrez/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { lazy, Suspense, useEffect } from 'react';
import app from '../../../config/app.json';
import { banco } from './dados/banco.ts';
import { temSessao, useEmJogo } from './pessoas/configuracao.ts';
import { Fechado } from './pessoas/Fechado.tsx';
import { type Rota, useRota } from './rotas.ts';
import { Analise } from './telas/Analise.tsx';
import { MontarPosicao } from './telas/Montagem.tsx';
import { PraticarRepertorio } from './telas/Praticar.tsx';
import { Descoberta } from './telas/Descoberta.tsx';
import { Relatorio } from './telas/Relatorio.tsx';
import { Tema } from './telas/Tema.tsx';
import { Estatisticas } from './telas/Estatisticas.tsx';
import { Aparencia } from './telas/Aparencia.tsx';
import { Conquistas } from './telas/Conquistas.tsx';
import { Dia, Dias } from './telas/Dia.tsx';
import { Duelo } from './telas/Duelo.tsx';
import { EscolherVisao, Visao } from './telas/Visao.tsx';
import { Conversa } from './telas/Conversa.tsx';
import { Licao } from './licao/Licao.tsx';
import { Creditos } from './telas/Creditos.tsx';
import { Ciclos, VoltaDoCiclo } from './telas/Ciclos.tsx';
import { Corrida } from './telas/Corrida.tsx';
import { Mates } from './telas/Mates.tsx';
import { Estudar, EstudarLinha } from './telas/Estudar.tsx';
import { Final } from './telas/Final.tsx';
import { Hoje } from './telas/Hoje.tsx';
import { Importar } from './telas/Importar.tsx';
import { Jogar } from './telas/Jogar.tsx';
import { TelaDaPartida } from './telas/Partida.tsx';
import { TelaDaRevisao } from './telas/Revisao.tsx';
import { MesasDaSimultanea, NovaSimultanea } from './telas/Simultanea.tsx';
import { Sessao } from './telas/Sessao.tsx';
import { Treinar } from './telas/Treinar.tsx';
import { Repertorio } from './telas/Repertorio.tsx';
import { MontarLinha } from './telas/MontarLinha.tsx';
import { Perfil } from './telas/Perfil.tsx';

const TelasDaBiblioteca = lazy(() => import('./biblioteca/index.tsx'));

const TelaDoLichess = lazy(() => import('./lichess/index.tsx'));
const TelasDasPessoas = lazy(() => import('./pessoas/index.tsx'));
const TelasDosMestres = lazy(() => import('./mestres/index.tsx'));

const TITULOS: Record<Rota['tela'], string> = {
  hoje: 'Hoje',
  jogar: 'Jogar',
  simultanea: 'Simultânea',
  treinar: 'Treinar',
  sessao: 'Treino',
  mates: 'Padrões de mate',
  corrida: 'Corrida',
  duelo: 'Duelo de táticas',
  visao: 'Visão do tabuleiro',
  dia: 'Exercício do dia',
  ciclos: 'Ciclos',
  volta: 'Volta do ciclo',
  licao: 'Aula',
  creditos: 'Sobre os mestres',
  estudar: 'Estudar',
  linha: 'Abertura',
  montar: 'Montar linha',
  praticar: 'Praticar repertório',
  repertorio: 'Meu repertório',
  final: 'Final',
  biblioteca: 'Biblioteca',
  posicao: 'Posição nos livros',
  livro: 'Sumário',
  leitor: 'Leitura',
  conceitos: 'Enciclopédia',
  conceito: 'Enciclopédia',
  amigo: 'Jogar com alguém',
  sala: 'Partida por link',
  lichess: 'Jogar no Lichess',
  conta: 'Conta',
  mestres: 'Mestres',
  mestre: 'Mestre',
  'meu-estilo': 'Encontre seu estilo',
  adivinhe: 'Adivinhe o lance',
  conversa: 'Sobre você',
  partida: 'Partida',
  revisao: 'Revisão',
  analise: 'Análise',
  montagem: 'Montar posição',
  estatisticas: 'Estatísticas',
  conquistas: 'Conquistas',
  importar: 'Importar partidas',
  descoberta: 'Descoberta',
  tema: 'Tema da semana',
  relatorio: 'Seus 30 dias',
  perfil: 'Perfil',
  aparencia: 'Aparência',
};

const DESTINOS = [
  { rota: 'hoje', nome: 'Hoje', peca: 'pawn', telas: ['hoje', 'descoberta', 'tema'] },
  {
    rota: 'jogar',
    nome: 'Jogar',
    peca: 'knight',
    telas: ['creditos', 'jogar', 'simultanea', 'partida', 'revisao', 'amigo', 'sala', 'lichess'],
  },
  {
    rota: 'treinar',
    nome: 'Treinar',
    peca: 'rook',
    telas: ['treinar', 'sessao', 'mates', 'corrida', 'ciclos', 'volta', 'duelo', 'visao', 'dia'],
  },
  {
    rota: 'estudar',
    nome: 'Estudar',
    peca: 'bishop',
    telas: [
      'estudar',
      'repertorio',
      'licao',
      'linha',
      'montar',
      'praticar',
      'final',
      'analise',
      'montagem',
      'biblioteca',
      'posicao',
      'livro',
      'leitor',
      'conceitos',
      'conceito',
      'mestres',
      'mestre',
      'meu-estilo',
      'adivinhe',
    ],
  },
  {
    rota: 'perfil',
    nome: 'Perfil',
    peca: 'king',
    telas: ['perfil', 'aparencia', 'importar', 'estatisticas', 'conquistas', 'relatorio', 'conta'],
  },
] as const;

/** No celular a barra some: o tabuleiro e os botões ocupam a tela. */
const COM_TABULEIRO = new Set<Rota['tela']>([
  'partida',
  'revisao',
  'sessao',
  'corrida',
  'duelo',
  'volta',
  'licao',
  'linha',
  'montar',
  'praticar',
  'final',
  'analise',
  'montagem',
  'leitor',
]);

/** O que continua aberto enquanto se joga com uma pessoa. Nada daqui ajuda a achar lance. */
const SEM_AJUDA = new Set<Rota['tela']>([
  'jogar',
  'amigo',
  'sala',
  'lichess',
  'perfil',
  'aparencia',
  'conta',
]);

export function App() {
  const rota = useRota();
  const emJogo = useEmJogo();
  useEffect(() => {
    if (!temSessao()) return;
    void import('./pessoas/servidor.ts').then((s) => s.conferirEmJogo());
    void import('./pessoas/sincronia.ts').then((s) => s.ligarSincronia());
  }, []);
  // Indefinido enquanto o banco abre; nulo quando a pessoa ainda não respondeu.
  const perfil = useLiveQuery(async () => (await banco.perfil.get('eu')) ?? null, []);
  const primeiraVez = perfil === null && (rota.tela === 'hoje' || rota.tela === 'jogar');
  const tela = primeiraVez ? 'conversa' : rota.tela;
  const foco =
    (COM_TABULEIRO.has(tela) && !emJogo) ||
    tela === 'sala' ||
    (rota.tela === 'lichess' && !!rota.id) ||
    (rota.tela === 'visao' && !!rota.modo) ||
    (rota.tela === 'dia' && !!rota.data) ||
    (rota.tela === 'adivinhe' && !!rota.id);
  // Aula de tema ou de mate pertence a Treinar. As outras, a Estudar.
  const area =
    rota.tela === 'licao' && (rota.tipo === 'tema' || rota.tipo === 'padrao') ? 'treinar' : tela;

  useEffect(() => {
    document.title = `${TITULOS[tela]}, ${app.nome}`;
    scrollTo(0, 0);
  }, [tela]);

  if (tela === 'conversa') {
    return (
      <main>
        <Conversa anteriores={perfil?.respostas ?? null} />
      </main>
    );
  }
  return (
    <div className="moldura" data-tela={tela} data-foco={foco}>
      <nav className="destinos" aria-label="Principal">
        {DESTINOS.map(({ rota: destino, nome, peca, telas }) => (
          <a
            key={destino}
            href={`#/${destino}`}
            aria-current={(telas as readonly string[]).includes(area) ? 'page' : undefined}
          >
            <DesenhoDePeca peca={peca} cor="tema" />
            {nome}
          </a>
        ))}
      </nav>
      <main>
        {emJogo && !SEM_AJUDA.has(tela) ? (
          <Fechado rota={emJogo} />
        ) : rota.tela === 'lichess' ? (
          <Suspense fallback={<p className="pagina">Abrindo</p>}>
            <TelaDoLichess id={rota.id} />
          </Suspense>
        ) : rota.tela === 'amigo' || rota.tela === 'sala' || rota.tela === 'conta' ? (
          <Suspense fallback={<p className="pagina">Abrindo</p>}>
            <TelasDasPessoas rota={rota} />
          </Suspense>
        ) : rota.tela === 'partida' ? (
          <TelaDaPartida key={rota.id} id={rota.id} />
        ) : rota.tela === 'revisao' ? (
          <TelaDaRevisao key={rota.id} id={rota.id} lance={rota.lance} />
        ) : tela === 'perfil' ? (
          <Perfil />
        ) : tela === 'importar' ? (
          <Importar />
        ) : tela === 'aparencia' ? (
          <Aparencia />
        ) : rota.tela === 'praticar' ? (
          <PraticarRepertorio key={rota.cor} cor={rota.cor} />
        ) : rota.tela === 'montagem' ? (
          <MontarPosicao key={rota.fen} fen={rota.fen} />
        ) : rota.tela === 'analise' ? (
          <Analise key={JSON.stringify(rota.origem)} origem={rota.origem} />
        ) : rota.tela === 'biblioteca' ||
          rota.tela === 'posicao' ||
          rota.tela === 'livro' ||
          rota.tela === 'leitor' ||
          rota.tela === 'conceitos' ||
          rota.tela === 'conceito' ? (
          <Suspense fallback={<p className="pagina">Abrindo</p>}>
            <TelasDaBiblioteca rota={rota} />
          </Suspense>
        ) : rota.tela === 'mestres' ||
          rota.tela === 'mestre' ||
          rota.tela === 'meu-estilo' ||
          rota.tela === 'adivinhe' ? (
          <Suspense fallback={<p className="pagina">Abrindo</p>}>
            <TelasDosMestres rota={rota} />
          </Suspense>
        ) : rota.tela === 'descoberta' ? (
          <Descoberta />
        ) : rota.tela === 'tema' ? (
          <Tema />
        ) : rota.tela === 'relatorio' ? (
          <Relatorio />
        ) : rota.tela === 'estatisticas' ? (
          <Estatisticas />
        ) : rota.tela === 'simultanea' ? (
          rota.grupo ? (
            <MesasDaSimultanea grupo={rota.grupo} />
          ) : (
            <NovaSimultanea />
          )
        ) : rota.tela === 'conquistas' ? (
          <Conquistas />
        ) : rota.tela === 'duelo' ? (
          <Duelo />
        ) : rota.tela === 'dia' ? (
          rota.data ? (
            <Dia key={rota.data} data={rota.data} />
          ) : (
            <Dias />
          )
        ) : rota.tela === 'visao' ? (
          rota.modo ? (
            <Visao key={rota.modo} modo={rota.modo} />
          ) : (
            <EscolherVisao />
          )
        ) : rota.tela === 'sessao' ? (
          <Sessao key={rota.id} qual={rota.id} />
        ) : rota.tela === 'licao' ? (
          <Licao key={`${rota.tipo}-${rota.id}`} tipo={rota.tipo} id={rota.id} />
        ) : rota.tela === 'creditos' ? (
          <Creditos />
        ) : rota.tela === 'mates' ? (
          <Mates />
        ) : rota.tela === 'ciclos' ? (
          <Ciclos />
        ) : rota.tela === 'volta' ? (
          <VoltaDoCiclo />
        ) : rota.tela === 'corrida' ? (
          <Corrida key={rota.id} modo={rota.id} />
        ) : rota.tela === 'repertorio' ? (
          <Repertorio />
        ) : rota.tela === 'linha' ? (
          <EstudarLinha key={rota.id} id={rota.id} />
        ) : rota.tela === 'montar' ? (
          <MontarLinha
            key={`${rota.cor}${rota.lances.join()}`}
            cor={rota.cor}
            comeco={rota.lances}
          />
        ) : rota.tela === 'final' ? (
          <Final key={rota.id} id={rota.id} />
        ) : tela === 'treinar' ? (
          <Treinar />
        ) : rota.tela === 'estudar' ? (
          <Estudar aba={rota.aba} />
        ) : tela === 'hoje' ? (
          perfil && <Hoje />
        ) : (
          perfil && (
            <Jogar
              key={rota.tela === 'jogar' ? rota.rival : null}
              rival={rota.tela === 'jogar' ? rota.rival : null}
            />
          )
        )}
      </main>
    </div>
  );
}
