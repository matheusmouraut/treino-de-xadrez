import type { Rota } from '../rotas.ts';
import { Biblioteca, BuscaPorPosicao } from './Biblioteca.tsx';
import { Conceito, Conceitos } from './Conceitos.tsx';
import { TelaDoLeitor } from './Leitor.tsx';
import { Sumario } from './Sumario.tsx';

export type RotaDaBiblioteca = Extract<
  Rota,
  { tela: 'biblioteca' | 'posicao' | 'livro' | 'leitor' | 'conceitos' | 'conceito' }
>;

/** Todas as telas da biblioteca, em um pedaço que só carrega quando alguma é aberta. */
export default function TelasDaBiblioteca({ rota }: { rota: RotaDaBiblioteca }) {
  switch (rota.tela) {
    case 'biblioteca':
      return <Biblioteca key={rota.busca} busca={rota.busca} />;
    case 'posicao':
      return <BuscaPorPosicao key={rota.fen} fen={rota.fen} />;
    case 'livro':
      return <Sumario key={rota.id} id={rota.id} />;
    case 'leitor':
      return (
        <TelaDoLeitor
          key={`${rota.id}/${rota.secao}/${rota.bloco}`}
          id={rota.id}
          secao={rota.secao}
          bloco={rota.bloco}
        />
      );
    case 'conceitos':
      return <Conceitos />;
    case 'conceito':
      return <Conceito key={rota.id} id={rota.id} />;
  }
}
