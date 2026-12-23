import {
  type Balanco,
  balancoDa,
  certosDa,
  metaDepoisDe,
  tempoDa,
  type Volta,
  VOLTAS,
} from '@xadrez/srs';
import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useState } from 'react';
import type { Ciclo } from '../dados/banco.ts';
import { irPara } from '../rotas.ts';
import {
  cicloAtual,
  concluirNoCiclo,
  criarCiclo,
  encerrarCiclo,
  estadoDe,
  lancesDo,
  TAMANHOS,
} from '../treino/ciclos.ts';
import type { Resultado } from '../treino/dados.ts';
import { Resolver } from '../treino/Resolver.tsx';

const tempo = (ms: number) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const BALANCOS: Record<Balanco, string> = {
  referencia: 'Este é o seu ponto de partida. As próximas voltas se comparam com ele.',
  cumprida: 'Meta cumprida: mais rápido, sem perder acertos.',
  apressada: 'O tempo baixou, mas os acertos também. Na próxima, acerte antes de acelerar.',
  lenta: 'Ficou acima da meta de tempo. A próxima meta parte desta volta.',
};

const foiHoje = (quando: number) => new Date(quando).toDateString() === new Date().toDateString();

export function Ciclos() {
  const ciclo = useLiveQuery(cicloAtual, []);
  if (ciclo === undefined) return <p className="pagina">Abrindo</p>;
  const ativo = !!ciclo && estadoDe(ciclo).ativo;
  return (
    <div className="pagina ciclos">
      <header>
        <h1>Ciclos</h1>
        <p>
          As mesmas posições, {VOLTAS} voltas, cada uma mais rápida. Na repetição, o desenho passa a
          ser reconhecido sem calcular tudo de novo.
        </p>
      </header>
      {ciclo && <Quadro ciclo={ciclo} />}
      {!ativo && <Novo outro={!!ciclo} />}
    </div>
  );
}

function Quadro({ ciclo }: { ciclo: Ciclo }) {
  const { completas, aberta, numero, proxima, ativo } = estadoDe(ciclo);
  const [encerrando, setEncerrando] = useState(false);
  const total = ciclo.exercicios.length;
  const lances = lancesDo(ciclo);
  const ultima = completas.at(-1);
  const linhas: Volta[] = aberta ? [...completas, aberta] : completas;
  return (
    <section aria-labelledby="voltas">
      <h2 id="voltas">
        {ativo ? `Volta ${numero} de ${VOLTAS}` : numero ? 'Ciclo encerrado' : 'Ciclo completo'}
      </h2>
      {ultima && <p>{BALANCOS[balancoDa(ultima, completas.at(-2), lances)]}</p>}
      {linhas.length > 0 ? (
        <table className="voltas">
          <thead>
            <tr>
              <th scope="col">Volta</th>
              <th scope="col">Certos</th>
              <th scope="col">Tempo</th>
              <th scope="col">Meta</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((v, i) => {
              const anterior = linhas[i - 1];
              return (
                <tr key={i}>
                  <th scope="row">{i + 1}</th>
                  <td>
                    {certosDa(v)} de {v.feitos.length}
                  </td>
                  <td>{tempo(tempoDa(v))}</td>
                  <td>{anterior ? tempo(metaDepoisDe(anterior, lances)) : 'Sem meta'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <p>{total} posições separadas. Na primeira volta não há meta: resolva com calma.</p>
      )}
      {ativo && (
        <>
          {aberta ? (
            <p>
              Você parou na posição {proxima + 1} de {total}.
            </p>
          ) : (
            ultima && (
              <p>
                Meta da próxima volta: {tempo(metaDepoisDe(ultima, lances))}, com pelo menos{' '}
                {certosDa(ultima)} certos.
                {foiHoje(ultima.quando) && ' Deixe para outro dia: o intervalo ajuda a fixar.'}
              </p>
            )
          )}
          <a className="b forte" href="#/treinar/ciclos/volta">
            {aberta ? 'Continuar a volta' : `Começar a volta ${numero}`}
          </a>
          {encerrando ? (
            <div className="acoes">
              <button type="button" className="b" onClick={() => setEncerrando(false)}>
                Manter
              </button>
              <button type="button" className="b" onClick={() => void encerrarCiclo(ciclo.id)}>
                Encerrar mesmo
              </button>
            </div>
          ) : (
            <button type="button" className="ligacao" onClick={() => setEncerrando(true)}>
              Encerrar este ciclo
            </button>
          )}
        </>
      )}
    </section>
  );
}

function Novo({ outro }: { outro: boolean }) {
  const [tamanho, setTamanho] = useState<number>(TAMANHOS[0]);
  const [estado, setEstado] = useState<'parado' | 'criando' | 'falhou'>('parado');
  const criar = () => {
    setEstado('criando');
    criarCiclo(tamanho).then(
      () => irPara('treinar/ciclos/volta'),
      () => setEstado('falhou'),
    );
  };
  return (
    <section aria-labelledby="novo">
      <h2 id="novo">{outro ? 'Começar outro' : 'Montar o conjunto'}</h2>
      <p>
        Táticas que você ainda não fez, um pouco abaixo do seu nível. Dá para parar no meio e
        continuar depois, mesmo sem internet.
      </p>
      <fieldset>
        <legend className="titulo">Quantas posições</legend>
        <div className="opcoes">
          {TAMANHOS.map((n) => (
            <label key={n} className="opcao">
              <input
                type="radio"
                name="tamanho"
                checked={tamanho === n}
                onChange={() => setTamanho(n)}
              />
              {n}
            </label>
          ))}
        </div>
      </fieldset>
      {estado === 'falhou' && (
        <p role="alert">Não consegui carregar os exercícios. Confira a internet.</p>
      )}
      <button type="button" className="b forte" disabled={estado === 'criando'} onClick={criar}>
        {estado === 'criando' ? 'Separando as posições' : 'Começar a volta 1'}
      </button>
    </section>
  );
}

/** Uma volta no tabuleiro. Cada posição é gravada na hora: sair no meio não perde nada. */
export function VoltaDoCiclo() {
  // Lido uma vez: a posição só muda quando a pessoa pede a próxima, não quando o banco grava.
  const [ciclo, setCiclo] = useState<Ciclo | null>(null);
  const [passo, setPasso] = useState(0);
  useEffect(() => {
    let vale = true;
    void cicloAtual().then((c) => {
      if (!vale) return;
      if (c && estadoDe(c).ativo) setCiclo(c);
      else irPara('treinar/ciclos', { trocar: true });
    });
    return () => {
      vale = false;
    };
  }, []);

  const [novos, setNovos] = useState<{ certo: boolean; ms: number }[]>([]);
  const estado = ciclo && estadoDe(ciclo);
  const indice = (estado?.proxima ?? 0) + passo;
  const exercicio = ciclo?.exercicios[indice];
  const id = ciclo?.id;
  const aoTerminar = useCallback(
    (r: Resultado) => {
      if (!exercicio || !id) return;
      setNovos((n) => [...n, { certo: r.acertou && r.dicas === 0, ms: r.ms }]);
      void concluirNoCiclo(id, exercicio, r);
    },
    [exercicio, id],
  );
  if (!ciclo || !estado || !exercicio) return <p className="pagina">Abrindo</p>;

  const total = ciclo.exercicios.length;
  const volta = { feitos: [...(estado.aberta?.feitos ?? []), ...novos], quando: 0 };
  const anterior = estado.completas.at(-1);
  const fim = indice + 1 >= total;
  return (
    <Resolver
      key={exercicio.id}
      exercicio={exercicio}
      titulo={`Volta ${estado.numero}, ${indice + 1} de ${total}`}
      pergunta={
        exercicio.cor === 'white'
          ? 'Ache o melhor lance das brancas'
          : 'Ache o melhor lance das pretas'
      }
      cabecalho={
        <dl className="placar">
          <div>
            <dt>Certos</dt>
            <dd>
              {certosDa(volta)} de {volta.feitos.length}
            </dd>
          </div>
          <div>
            <dt>Tempo</dt>
            <dd>{tempo(tempoDa(volta))}</dd>
          </div>
          {anterior && (
            <div>
              <dt>Meta</dt>
              <dd>{tempo(metaDepoisDe(anterior, lancesDo(ciclo)))}</dd>
            </div>
          )}
        </dl>
      }
      seguir={fim ? 'Ver o resultado' : 'Próximo'}
      aoTerminar={aoTerminar}
      aoSeguir={() => (fim ? irPara('treinar/ciclos', { trocar: true }) : setPasso(passo + 1))}
      aoSair={() => irPara('treinar/ciclos', { trocar: true })}
    />
  );
}
