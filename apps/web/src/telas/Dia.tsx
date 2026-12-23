import { dataLocal, type Exercicio, exercicioDoDia, Partida, ultimasDatas } from '@xadrez/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useState } from 'react';
import { banco } from '../dados/banco.ts';
import { irPara } from '../rotas.ts';
import { Miniatura } from '../tabuleiro/Tabuleiro.tsx';
import { concluir, doDia, type Resultado } from '../treino/dados.ts';
import { Resolver } from '../treino/Resolver.tsx';

const DIAS = 7;
const escrever = (data: string) => {
  const texto = new Date(`${data}T12:00:00`).toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

/** Primeira resposta de cada exercício do dia, pelo id do exercício. */
async function respostas(): Promise<Map<string, boolean>> {
  const eventos = await banco.eventos.where('tipo').equals('exercicio-feito').sortBy('quando');
  const mapa = new Map<string, boolean>();
  for (const e of eventos) {
    if (e.tipo === 'exercicio-feito' && e.modo === 'dia' && !mapa.has(e.exercicio)) {
      mapa.set(e.exercicio, e.acertou && !e.dicas);
    }
  }
  return mapa;
}

/** Indefinido enquanto carrega, nulo quando não deu. */
function useDoDia(data: string) {
  const [lido, setLido] = useState<{ data: string; exercicio: Exercicio | null }>();
  useEffect(() => {
    let vale = true;
    doDia(data).then(
      (exercicio) => vale && setLido({ data, exercicio }),
      () => vale && setLido({ data, exercicio: null }),
    );
    return () => {
      vale = false;
    };
  }, [data]);
  return lido?.data === data ? lido.exercicio : undefined;
}

export function Dias() {
  const [datas] = useState(() => ultimasDatas(Date.now(), DIAS));
  const [hoje = '', ...antes] = datas;
  const exercicio = useDoDia(hoje);
  const feitas = useLiveQuery(async () => {
    const [dadas, ids] = await Promise.all([
      respostas(),
      Promise.all(datas.map((d) => doDia(d).catch(() => null))),
    ]);
    return new Map(datas.map((d, i) => [d, dadas.get(ids[i]?.id ?? '')]));
  }, [datas]);
  if (!feitas || exercicio === undefined) return <p className="pagina">Abrindo</p>;
  const situacao = (d: string) => {
    const r = feitas.get(d);
    return r === undefined ? 'Por fazer' : r ? 'De primeira' : 'Errou ou usou dica';
  };
  return (
    <div className="pagina dias">
      <header>
        <h1>Exercício do dia</h1>
        <p>Uma posição por dia, igual para todo mundo. Segunda é fácil e domingo é difícil.</p>
      </header>
      {exercicio ? (
        <a className="porta" href={`#/treinar/dia/${hoje}`}>
          <Miniatura
            fen={Partida.deLances(exercicio.lances.slice(0, 1), exercicio.fen).fen}
            orientacao={exercicio.cor}
          />
          <span>
            <b>Hoje</b>
            <span>
              {escrever(hoje)}. {situacao(hoje)}. {exercicio.cor === 'white' ? 'Brancas' : 'Pretas'}{' '}
              jogam.
            </span>
          </span>
          <span className="b forte">{feitas.get(hoje) === undefined ? 'Resolver' : 'Rever'}</span>
        </a>
      ) : (
        <p role="alert">Não consegui carregar o exercício. Confira a internet.</p>
      )}
      <section aria-labelledby="dias-antes">
        <h2 id="dias-antes">Dias anteriores</h2>
        <ul className="lista curta">
          {antes.map((d) => (
            <li key={d}>
              <a href={`#/treinar/dia/${d}`}>
                <span>
                  <b>{escrever(d)}</b>
                  <span className="suave">{situacao(d)}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>
      <a className="b" href="#/treinar">
        Voltar para Treinar
      </a>
    </div>
  );
}

export function Dia({ data }: { data: string }) {
  const [rodada, setRodada] = useState(0);
  const exercicio = useDoDia(data);
  // Data que ainda não chegou não abre.
  const [hoje] = useState(() => dataLocal(Date.now()));
  const vale = !!exercicioDoDia(data) && data <= hoje;
  const aoTerminar = useCallback(
    async (r: Resultado) => {
      // Só a primeira resposta conta. Refazer é livre.
      if (exercicio && !(await respostas()).has(exercicio.id)) await concluir(exercicio, r, 'dia');
    },
    [exercicio],
  );
  if (vale && exercicio === undefined) return <p className="pagina">Abrindo</p>;
  if (!vale || !exercicio) {
    return (
      <div className="pagina esperando">
        <h1>Exercício do dia</h1>
        <p role="alert">
          {vale
            ? 'Não consegui carregar o exercício. Confira a internet.'
            : 'Não há exercício para esta data.'}
        </p>
        <a className="b" href="#/treinar/dia">
          Ver os dias
        </a>
      </div>
    );
  }
  return (
    <Resolver
      key={rodada}
      exercicio={exercicio}
      titulo={`Exercício do dia, ${escrever(data)}`}
      pergunta={
        exercicio.cor === 'white'
          ? 'Ache o melhor lance das brancas'
          : 'Ache o melhor lance das pretas'
      }
      cabecalho={
        <div className="topo-da-aula">
          <p className="titulo">{escrever(data)}</p>
          <button type="button" className="ligacao" onClick={() => setRodada(rodada + 1)}>
            Recomeçar
          </button>
        </div>
      }
      seguir="Ver os dias"
      aoTerminar={(r) => void aoTerminar(r)}
      aoSeguir={() => irPara('treinar/dia')}
      aoSair={() => irPara('treinar/dia')}
    />
  );
}
