import type { Exercicio } from '@xadrez/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useRef, useState } from 'react';
import { banco, gravarEvento } from '../dados/banco.ts';
import { irPara } from '../rotas.ts';
import { concluir, escolherSubindo, type Resultado } from '../treino/dados.ts';
import { Resolver } from '../treino/Resolver.tsx';

export type ModoDeCorrida = 'corrida' | 'sobrevivencia';
const TEMPO_MS = 180_000;
const VIDAS = 3;
/** Tempo para ver o que aconteceu antes do próximo. */
const PAUSA_MS = 700;

const relogio = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Exercícios cada vez mais difíceis. Acaba no terceiro erro e, na corrida, também no tempo. */
export function Corrida({ modo }: { modo: ModoDeCorrida }) {
  const [rodada, setRodada] = useState(0);
  return <Uma key={rodada} modo={modo} aoRepetir={() => setRodada(rodada + 1)} />;
}

function Uma({ modo, aoRepetir }: { modo: ModoDeCorrida; aoRepetir: () => void }) {
  const nome = modo === 'corrida' ? 'Corrida' : 'Sobrevivência';
  const [fila, setFila] = useState<Exercicio[] | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [notas, setNotas] = useState<boolean[]>([]);
  const [atual, setAtual] = useState(0);
  const [fim, setFim] = useState(0);
  const [agora, setAgora] = useState(0);
  const gravou = useRef(false);
  const recorde = useLiveQuery(async () => {
    const eventos = await banco.eventos.where('tipo').equals('corrida-terminada').toArray();
    return Math.max(
      0,
      ...eventos.flatMap((e) =>
        e.tipo === 'corrida-terminada' && e.modo === modo ? [e.certos] : [],
      ),
    );
  }, [modo]);

  useEffect(() => {
    let vale = true;
    escolherSubindo().then(
      (f) => {
        if (!vale) return;
        setFila(f);
        setAgora(Date.now());
        setFim(Date.now() + TEMPO_MS);
      },
      () => vale && setFalhou(true),
    );
    return () => {
      vale = false;
    };
  }, []);

  const certos = notas.filter(Boolean).length;
  const erros = notas.length - certos;
  const resta = fim - agora;
  const acabou =
    !!fila && (erros >= VIDAS || atual >= fila.length || (modo === 'corrida' && resta <= 0));

  useEffect(() => {
    if (modo !== 'corrida' || !fila || acabou) return;
    const tique = setInterval(() => setAgora(Date.now()), 250);
    return () => clearInterval(tique);
  }, [modo, fila, acabou]);

  useEffect(() => {
    if (!acabou || gravou.current) return;
    gravou.current = true;
    void gravarEvento({ tipo: 'corrida-terminada', modo, certos, erros });
  }, [acabou, modo, certos, erros]);

  const exercicio = fila?.[atual];
  const aoTerminar = useCallback(
    (r: Resultado) => {
      if (!exercicio) return;
      void concluir(exercicio, r, 'corrida');
      setTimeout(() => {
        setNotas((n) => [...n, r.acertou]);
        setAtual((n) => n + 1);
      }, PAUSA_MS);
    },
    [exercicio],
  );

  if (falhou || !fila || acabou || !exercicio) {
    return (
      <div className="pagina esperando">
        <h1>{nome}</h1>
        {falhou ? (
          <p role="alert">Não consegui carregar os exercícios. Confira a internet.</p>
        ) : !fila ? (
          <p>Separando os exercícios</p>
        ) : (
          <>
            <p className="grande">{certos}</p>
            <p>
              {certos === 1 ? 'resolvido' : 'resolvidos'}. Sua melhor marca é{' '}
              {Math.max(recorde ?? 0, certos)}.
            </p>
            {erros > 0 && <p>Os que você errou voltam na revisão.</p>}
          </>
        )}
        {(falhou || fila) && (
          <button type="button" className="b forte" onClick={aoRepetir}>
            Tentar de novo
          </button>
        )}
        <a className="b" href="#/treinar">
          Voltar para Treinar
        </a>
      </div>
    );
  }
  return (
    <Resolver
      key={atual}
      exercicio={exercicio}
      rapido
      titulo={nome}
      pergunta={exercicio.cor === 'white' ? 'Brancas jogam' : 'Pretas jogam'}
      cabecalho={
        <dl className="placar">
          <div>
            <dt>Certos</dt>
            <dd>{certos}</dd>
          </div>
          <div>
            <dt>Erros</dt>
            <dd>
              {erros} de {VIDAS}
            </dd>
          </div>
          {modo === 'corrida' && (
            <div>
              <dt>Tempo</dt>
              <dd>{relogio(resta)}</dd>
            </div>
          )}
        </dl>
      }
      seguir=""
      aoTerminar={aoTerminar}
      aoSeguir={() => undefined}
      aoSair={() => irPara('treinar')}
    />
  );
}
