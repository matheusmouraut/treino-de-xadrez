import type { Rota } from '../rotas.ts';
import { Conta } from './Conta.tsx';
import { Convidar } from './Convidar.tsx';
import { TelaDaSala } from './Sala.tsx';

export type RotaDasPessoas = Extract<Rota, { tela: 'amigo' | 'sala' | 'conta' }>;

/** Partida por link e conta, em um pedaço que só carrega quando alguma é aberta. */
export default function TelasDasPessoas({ rota }: { rota: RotaDasPessoas }) {
  switch (rota.tela) {
    case 'amigo':
      return <Convidar />;
    case 'sala':
      return <TelaDaSala key={rota.id} id={rota.id} />;
    case 'conta':
      return <Conta />;
  }
}
