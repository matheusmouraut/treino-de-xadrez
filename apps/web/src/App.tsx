import { DesenhoDePeca } from '@xadrez/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import app from '../../../config/app.json';
import { banco } from './dados/banco.ts';
import { type Rota, useRota } from './rotas.ts';
import { Aparencia } from './telas/Aparencia.tsx';
import { Conversa } from './telas/Conversa.tsx';
import { Importar } from './telas/Importar.tsx';
import { Jogar } from './telas/Jogar.tsx';
import { TelaDaPartida } from './telas/Partida.tsx';
import { TelaDaRevisao } from './telas/Revisao.tsx';
import { Perfil } from './telas/Perfil.tsx';

const TITULOS: Record<Rota['tela'], string> = {
  jogar: 'Jogar',
  conversa: 'Sobre você',
  partida: 'Partida',
  revisao: 'Revisão',
  importar: 'Importar partidas',
  perfil: 'Perfil',
  aparencia: 'Aparência',
};

// Só os destinos que já funcionam. A barra cresce a cada fase.
const DESTINOS = [
  { rota: 'jogar', nome: 'Jogar', peca: 'knight', telas: ['jogar', 'partida', 'revisao'] },
  { rota: 'perfil', nome: 'Perfil', peca: 'king', telas: ['perfil', 'aparencia', 'importar'] },
] as const;

export function App() {
  const rota = useRota();
  // Indefinido enquanto o banco abre; nulo quando a pessoa ainda não respondeu.
  const perfil = useLiveQuery(async () => (await banco.perfil.get('eu')) ?? null, []);
  const primeiraVez = perfil === null && rota.tela === 'jogar';
  const tela = primeiraVez ? 'conversa' : rota.tela;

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
    <div className="moldura" data-tela={tela}>
      <nav className="destinos" aria-label="Principal">
        {DESTINOS.map(({ rota: destino, nome, peca, telas }) => (
          <a
            key={destino}
            href={`#/${destino}`}
            aria-current={(telas as readonly string[]).includes(tela) ? 'page' : undefined}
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
        ) : (
          perfil && <Jogar />
        )}
      </main>
    </div>
  );
}
