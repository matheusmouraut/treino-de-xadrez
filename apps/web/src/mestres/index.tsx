import type { Rota } from '../rotas.ts';
import { Adivinhe, PartidasParaAdivinhar } from './Adivinhe.tsx';
import { Ficha } from './Ficha.tsx';
import { Lista } from './Lista.tsx';
import { MeuEstilo } from './MeuEstilo.tsx';

export type RotaDosMestres = Extract<
  Rota,
  { tela: 'mestres' | 'mestre' | 'meu-estilo' | 'adivinhe' }
>;

/** As telas dos mestres, em um pedaço que só carrega quando alguma é aberta. */
export default function TelasDosMestres({ rota }: { rota: RotaDosMestres }) {
  switch (rota.tela) {
    case 'mestres':
      return <Lista />;
    case 'mestre':
      return <Ficha key={rota.id} id={rota.id} />;
    case 'meu-estilo':
      return <MeuEstilo />;
    case 'adivinhe':
      return rota.id ? <Adivinhe key={rota.id} id={rota.id} /> : <PartidasParaAdivinhar />;
  }
}
