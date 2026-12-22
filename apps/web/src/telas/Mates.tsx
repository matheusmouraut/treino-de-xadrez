import { PADROES_DE_MATE } from '@xadrez/content';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { banco } from '../dados/banco.ts';
import { Miniatura } from '../tabuleiro/Tabuleiro.tsx';
import { exemplosDeMate, matesDoPadrao } from '../treino/extras.ts';

export function Mates() {
  const [exemplos, setExemplos] = useState<Awaited<ReturnType<typeof exemplosDeMate>>>();
  useEffect(() => {
    let vale = true;
    void exemplosDeMate().then((e) => vale && setExemplos(e));
    return () => {
      vale = false;
    };
  }, []);
  const feitos = useLiveQuery(async () => {
    const eventos = await banco.eventos.where('tipo').equals('exercicio-feito').toArray();
    const certos = new Set(
      eventos.flatMap((e) => (e.tipo === 'exercicio-feito' && e.acertou ? [e.exercicio] : [])),
    );
    const contas = await Promise.all(
      PADROES_DE_MATE.map(async ({ id }) => {
        const deles = await matesDoPadrao(id);
        return [id, deles.filter((x) => certos.has(x.id)).length] as const;
      }),
    );
    return new Map(contas);
  }, []);
  if (!exemplos || !feitos) return <p className="pagina">Abrindo</p>;
  return (
    <div className="pagina">
      <h1>Padrões de mate</h1>
      <p>Guarde o desenho: onde está o rei, quem dá o xeque e o que tira as casas.</p>
      <ul className="lista mates">
        {PADROES_DE_MATE.map(({ id, nome, ideia }) => {
          const exemplo = exemplos.get(id);
          return (
            <li key={id}>
              <a href={`#/licao/padrao/${id}`}>
                {exemplo && <Miniatura fen={exemplo.fen} orientacao={exemplo.cor} />}
                <span>
                  <b>{nome}</b>
                  <span className="suave">{ideia}</span>
                  {!!feitos.get(id) && (
                    <span className="progresso">{feitos.get(id)} de 10 de primeira</span>
                  )}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
