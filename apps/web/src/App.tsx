import { DesenhoDePeca } from '@xadrez/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import app from '../../../config/app.json';
import { banco } from './dados/banco.ts';
import { type Rota, useRota } from './rotas.ts';
import { Aparencia } from './telas/Aparencia.tsx';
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
import { Sessao } from './telas/Sessao.tsx';
import { Treinar } from './telas/Treinar.tsx';
import { Repertorio } from './telas/Repertorio.tsx';
import { MontarLinha } from './telas/MontarLinha.tsx';
import { Perfil } from './telas/Perfil.tsx';

const TITULOS: Record<Rota['tela'], string> = {
  hoje: 'Hoje',
  jogar: 'Jogar',
  treinar: 'Treinar',
  sessao: 'Treino',
  mates: 'Padrões de mate',
  corrida: 'Corrida',
  ciclos: 'Ciclos',
  volta: 'Volta do ciclo',
  licao: 'Aula',
  creditos: 'Sobre os mestres',
  estudar: 'Estudar',
  linha: 'Abertura',
  montar: 'Montar linha',
  repertorio: 'Meu repertório',
  final: 'Final',
  conversa: 'Sobre você',
  partida: 'Partida',
  revisao: 'Revisão',
  importar: 'Importar partidas',
  perfil: 'Perfil',
  aparencia: 'Aparência',
};

const DESTINOS = [
  { rota: 'hoje', nome: 'Hoje', peca: 'pawn', telas: ['hoje'] },
  {
    rota: 'jogar',
    nome: 'Jogar',
    peca: 'knight',
    telas: ['creditos', 'jogar', 'partida', 'revisao'],
  },
  {
    rota: 'treinar',
    nome: 'Treinar',
    peca: 'rook',
    telas: ['treinar', 'sessao', 'mates', 'corrida', 'ciclos', 'volta'],
  },
  {
    rota: 'estudar',
    nome: 'Estudar',
    peca: 'bishop',
    telas: ['estudar', 'repertorio', 'licao', 'linha', 'montar', 'final'],
  },
  { rota: 'perfil', nome: 'Perfil', peca: 'king', telas: ['perfil', 'aparencia', 'importar'] },
] as const;

/** No celular a barra some: o tabuleiro e os botões ocupam a tela. */
const COM_TABULEIRO = new Set<Rota['tela']>([
  'partida',
  'revisao',
  'sessao',
  'corrida',
  'volta',
  'licao',
  'linha',
  'montar',
  'final',
]);

export function App() {
  const rota = useRota();
  // Indefinido enquanto o banco abre; nulo quando a pessoa ainda não respondeu.
  const perfil = useLiveQuery(async () => (await banco.perfil.get('eu')) ?? null, []);
  const primeiraVez = perfil === null && (rota.tela === 'hoje' || rota.tela === 'jogar');
  const tela = primeiraVez ? 'conversa' : rota.tela;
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
    <div className="moldura" data-tela={tela} data-foco={COM_TABULEIRO.has(tela)}>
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
        {rota.tela === 'partida' ? (
          <TelaDaPartida key={rota.id} id={rota.id} />
        ) : rota.tela === 'revisao' ? (
          <TelaDaRevisao key={rota.id} id={rota.id} lance={rota.lance} />
        ) : tela === 'perfil' ? (
          <Perfil />
        ) : tela === 'importar' ? (
          <Importar />
        ) : tela === 'aparencia' ? (
          <Aparencia />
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
          perfil && <Jogar />
        )}
      </main>
    </div>
  );
}
