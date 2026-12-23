import { LEITURAS, PADROES_DE_MATE } from '@xadrez/content';
import { type Exercicio, habilidadesDe, TEMAS } from '@xadrez/core';
import { useCallback, useEffect, useState } from 'react';
import { LeituraDoTema } from '../biblioteca/LeituraDoTema.tsx';
import { Licao } from '../licao/Licao.tsx';
import { irPara } from '../rotas.ts';
import {
  concluir,
  escolher,
  type ModoDeTreino,
  type Resultado,
  REVISAO_MAXIMA,
  vencidos,
} from '../treino/dados.ts';
import { matesDoPadrao } from '../treino/extras.ts';
import { Resolver } from '../treino/Resolver.tsx';

/** `misto`, `revisao`, `erros` ou o nome de um tema. */
async function preparar(qual: string): Promise<{ modo: ModoDeTreino; fila: Exercicio[] }> {
  if (qual === 'revisao' || qual === 'erros') {
    const cartoes = await vencidos(Date.now()).sortBy('memoria.vence');
    const meus = qual === 'erros' ? cartoes.filter((c) => c.tipo === 'erro') : cartoes;
    return { modo: qual, fila: meus.slice(0, REVISAO_MAXIMA).map((c) => c.exercicio) };
  }
  if (qual.startsWith('padrao-')) {
    return { modo: 'tema', fila: await matesDoPadrao(qual.slice('padrao-'.length)) };
  }
  if (qual === 'misto') return { modo: 'misto', fila: await escolher(null) };
  return { modo: 'tema', fila: await escolher(qual) };
}
const NOMES: Record<string, string> = {
  misto: 'Tática misturada',
  revisao: 'Revisão',
  erros: 'Seus erros',
};

export function Sessao({ qual }: { qual: string }) {
  const [rodada, setRodada] = useState(0);
  const [dados, setDados] = useState<{ modo: ModoDeTreino; fila: Exercicio[] } | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [notas, setNotas] = useState<boolean[]>([]);
  const [atual, setAtual] = useState(0);
  const [vendo, setVendo] = useState(false);
  const padrao = PADROES_DE_MATE.find((p) => `padrao-${p.id}` === qual);
  const nome = (padrao && `Mate: ${padrao.nome}`) ?? NOMES[qual] ?? TEMAS[qual] ?? 'Treino';

  useEffect(() => {
    let vale = true;
    preparar(qual).then(
      (d) => vale && setDados(d),
      () => vale && setFalhou(true),
    );
    return () => {
      vale = false;
    };
  }, [qual, rodada]);

  const exercicio = dados?.fila[atual];
  const modo = dados?.modo;
  const aoTerminar = useCallback(
    (r: Resultado) => {
      if (!exercicio || !modo) return;
      setNotas((n) => [...n, r.acertou]);
      void concluir(exercicio, r, modo);
    },
    [exercicio, modo],
  );
  const sair = () => irPara(padrao ? 'treinar/mates' : 'treinar');
  const recomecar = () => {
    setDados(null);
    setFalhou(false);
    setNotas([]);
    setAtual(0);
    setRodada(rodada + 1);
  };

  if (!dados || !dados.fila.length || !exercicio) {
    const acabou = !!dados?.fila.length;
    const certos = notas.filter(Boolean).length;
    // Uma leitura sobre o que mais falhou, se houver seção que combine.
    const falhas = Map.groupBy(
      (dados?.fila ?? []).flatMap((e, i) => (notas[i] === false ? habilidadesDe(e.temas) : [])),
      (h) => h,
    );
    const errada = [...falhas]
      .filter(([h]) => LEITURAS[h])
      .sort(([, a], [, b]) => b.length - a.length)[0]?.[0];
    return (
      <div className="pagina esperando">
        <h1>{nome}</h1>
        {falhou ? (
          <p role="alert">Não consegui carregar os exercícios. Confira a internet.</p>
        ) : !dados ? (
          <p>Separando os exercícios</p>
        ) : acabou ? (
          <>
            <Azulejos total={dados.fila.length} notas={notas} atual={-1} />
            <p className="grande">
              {certos} de {notas.length}
            </p>
            <p>
              {certos === notas.length
                ? 'Todos de primeira.'
                : 'Os que você errou voltam na revisão, no momento certo.'}
            </p>
            {errada && <LeituraDoTema habilidade={errada} />}
          </>
        ) : (
          <p>
            {qual === 'erros'
              ? 'Nenhum erro seu para treinar agora. Eles saem das partidas analisadas no Perfil.'
              : 'Nada para revisar agora.'}
          </p>
        )}
        {(falhou || (acabou && modo !== 'revisao' && modo !== 'erros')) && (
          <button type="button" className="b forte" onClick={recomecar}>
            {falhou ? 'Tentar de novo' : padrao ? 'Repetir' : 'Mais 10'}
          </button>
        )}
        <a className="b" href={padrao ? '#/treinar/mates' : '#/hoje'}>
          {padrao ? 'Voltar para os padrões' : 'Voltar para Hoje'}
        </a>
      </div>
    );
  }
  const exemplo = padrao
    ? ({ tipo: 'padrao', id: padrao.id } as const)
    : qual in TEMAS && ({ tipo: 'tema', id: qual } as const);
  return (
    <>
      {vendo && exemplo && <Licao {...exemplo} aoFechar={() => setVendo(false)} />}
      <div hidden={vendo}>
        <Resolver
          key={`${rodada}-${atual}`}
          exercicio={exercicio}
          titulo={`${nome}, ${atual + 1} de ${dados.fila.length}`}
          pergunta={
            padrao?.ideia ??
            exercicio.titulo ??
            (exercicio.cor === 'white'
              ? 'Ache o melhor lance das brancas'
              : 'Ache o melhor lance das pretas')
          }
          cabecalho={
            <div className="topo-da-aula">
              <Azulejos total={dados.fila.length} notas={notas} atual={atual} />
              {exemplo && (
                <button type="button" className="ligacao" onClick={() => setVendo(true)}>
                  Ver exemplo
                </button>
              )}
            </div>
          }
          seguir={atual + 1 < dados.fila.length ? 'Próximo' : 'Ver o resultado'}
          aoTerminar={aoTerminar}
          aoSeguir={() => setAtual(atual + 1)}
          aoSair={sair}
        />
      </div>
    </>
  );
}

/** Um azulejo por exercício: cheio quando saiu de primeira, partido quando não. */
function Azulejos(props: { total: number; notas: boolean[]; atual: number }) {
  const certos = props.notas.filter(Boolean).length;
  return (
    <div
      className="fita"
      role="img"
      aria-label={`${props.notas.length} de ${props.total} feitos, ${certos} de primeira`}
    >
      {Array.from({ length: props.total }, (_, i) => (
        <i
          key={i}
          data-estado={
            props.notas[i] === undefined
              ? i === props.atual
                ? 'agora'
                : 'nao-sei'
              : props.notas[i]
                ? 'firme'
                : 'treinar'
          }
        />
      ))}
    </div>
  );
}
