import {
  aberturasDeEstudo,
  type AberturaDeEstudo,
  type FinalDeEstudo,
  FINAIS,
  type LinhaDeEstudo,
} from '@xadrez/content';
import { type Exercicio, FEN_INICIAL } from '@xadrez/core';
import { decorado } from '@xadrez/srs';
import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useMemo, useState } from 'react';
import { banco } from '../dados/banco.ts';
import { irPara } from '../rotas.ts';
import { Miniatura } from '../tabuleiro/Tabuleiro.tsx';
import { concluir, guardarCartao, type Resultado } from '../treino/dados.ts';
import { Resolver } from '../treino/Resolver.tsx';

const GRUPOS: FinalDeEstudo['grupo'][] = [
  'Mates básicos',
  'Rei e peão',
  'Torre e peão',
  'Outros finais',
];

export function Estudar() {
  const dados = useLiveQuery(async () => {
    const [cartoes, eventos] = await Promise.all([
      banco.cartoes.where('tipo').equals('abertura').toArray(),
      banco.eventos.where('tipo').equals('exercicio-feito').toArray(),
    ]);
    return {
      linhas: new Map(cartoes.map((c) => [c.id, decorado(c.memoria) ? 'firme' : 'indo-bem'])),
      finais: new Set(
        eventos.flatMap((e) =>
          e.tipo === 'exercicio-feito' && e.modo === 'final' && e.acertou ? [e.exercicio] : [],
        ),
      ),
    };
  }, []);
  if (!dados) return <p className="pagina">Abrindo</p>;
  const lado = (cor: 'white' | 'black') => aberturasDeEstudo().filter((a) => a.cor === cor);
  return (
    <div className="pagina estudar">
      <h1>Estudar</h1>
      {(['white', 'black'] as const).map((cor) => (
        <section key={cor} aria-labelledby={`ab-${cor}`}>
          <h2 id={`ab-${cor}`}>
            {cor === 'white' ? 'Aberturas de brancas' : 'Aberturas de pretas'}
          </h2>
          <div className="areas">
            {lado(cor).map((a) => (
              <Abertura key={a.id} abertura={a} estados={dados.linhas} />
            ))}
          </div>
        </section>
      ))}
      <section aria-labelledby="finais">
        <h2 id="finais">Finais</h2>
        {GRUPOS.map((grupo) => (
          <div key={grupo} className="grupo">
            <h3>{grupo}</h3>
            <ul className="cartoes">
              {FINAIS.filter((f) => f.grupo === grupo).map((f) => (
                <li key={f.id}>
                  <a href={`#/estudar/final/${f.id}`}>
                    <Miniatura fen={f.fen} orientacao={f.cor} />
                    <span>
                      <b>{f.nome}</b>
                      <span className="suave">
                        {dados.finais.has(`final-${f.id}`)
                          ? 'Feito sem escorregar'
                          : f.meta === 'vencer'
                            ? 'Ganhe'
                            : 'Segure o empate'}
                      </span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </div>
  );
}

function Abertura(props: { abertura: AberturaDeEstudo; estados: Map<string, string> }) {
  const { abertura, estados } = props;
  const sabidas = abertura.linhas.filter((l) => estados.has(idDaLinha(l))).length;
  return (
    <details>
      <summary>
        <span>
          <b>{abertura.nome}</b>
          <span className="suave">
            {sabidas ? `${sabidas} de ${abertura.linhas.length} linhas` : abertura.contra}
          </span>
        </span>
        <span className="ladrilhos" aria-hidden="true">
          {abertura.linhas.map((l) => (
            <i key={l.id} data-estado={estados.get(idDaLinha(l)) ?? 'nao-sei'} />
          ))}
        </span>
      </summary>
      <p className="ideia-da-abertura">{abertura.ideia}</p>
      <ul>
        {abertura.linhas.map((l) => (
          <li key={l.id} className="linha">
            <a href={`#/estudar/linha/${l.id}`}>
              <b>{l.nome}</b>
              <span className="suave">
                {estados.has(idDaLinha(l)) ? 'Praticar de novo' : 'Aprender'}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}

const idDaLinha = (l: LinhaDeEstudo) => `abertura-${l.id}`;
export const comoExercicio = (a: AberturaDeEstudo, l: LinhaDeEstudo): Exercicio => ({
  id: idDaLinha(l),
  fen: FEN_INICIAL,
  lances: l.lances,
  cor: a.cor,
  temas: [],
  rating: null,
  titulo: `${a.nome}: ${l.nome}`,
  explicacao: l.plano,
});

/** Primeiro com a seta, depois de memória. Aí a linha entra na revisão. */
export function EstudarLinha({ id }: { id: string }) {
  const achada = useMemo(() => {
    for (const a of aberturasDeEstudo()) {
      const l = a.linhas.find((x) => x.id === id);
      if (l) return { abertura: a, linha: l, exercicio: comoExercicio(a, l) };
    }
    return null;
  }, [id]);
  const [guiado, setGuiado] = useState(true);
  const [vez, setVez] = useState(0);
  const exercicio = achada?.exercicio;
  const aoTerminar = useCallback(
    (r: Resultado) => {
      if (guiado || !exercicio) return;
      void guardarCartao('abertura', exercicio).then(() => concluir(exercicio, r, 'abertura'));
    },
    [guiado, exercicio],
  );
  if (!achada || !exercicio) {
    return (
      <div className="pagina">
        <h1>Linha não encontrada</h1>
        <a className="b" href="#/estudar">
          Voltar para Estudar
        </a>
      </div>
    );
  }
  const { abertura, linha } = achada;
  return (
    <Resolver
      key={vez}
      exercicio={exercicio}
      titulo={`${abertura.nome}, ${linha.nome}`}
      pergunta={guiado ? 'Siga a seta' : 'Agora de memória'}
      guiado={guiado}
      cabecalho={
        <p className="suave">
          {abertura.nome}: {linha.nome}
        </p>
      }
      seguir={guiado ? 'Fazer de memória' : 'Voltar para Estudar'}
      aoTerminar={aoTerminar}
      aoSeguir={() => {
        if (!guiado) return irPara('estudar');
        setGuiado(false);
        setVez(vez + 1);
      }}
      aoSair={() => irPara('estudar')}
    />
  );
}
