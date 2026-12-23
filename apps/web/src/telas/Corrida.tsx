import { type Exercicio, type PassoDoRival, placarDoRival, simularRival } from '@xadrez/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useRef, useState } from 'react';
import { banco, gravarEvento } from '../dados/banco.ts';
import { irPara } from '../rotas.ts';
import { concluir, escolherSubindo, type Resultado } from '../treino/dados.ts';
import { Resolver } from '../treino/Resolver.tsx';
import type { Rival } from './Duelo.tsx';

export type ModoDeCorrida = 'corrida' | 'sobrevivencia' | 'duelo';
const NOMES: Record<ModoDeCorrida, string> = {
  corrida: 'Corrida',
  sobrevivencia: 'Sobrevivência',
  duelo: 'Duelo',
};
const TEMPO_MS = 180_000;
const VIDAS = 3;
/** Tempo para ver o que aconteceu antes do próximo. */
const PAUSA_MS = 700;

const relogio = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Exercícios cada vez mais difíceis. Acaba no terceiro erro e, na corrida, também no tempo. */
type Props = {
  modo: ModoDeCorrida;
  /** Só no duelo. */
  rival?: Rival;
  aoSair?: () => void;
};

export function Corrida(props: Props) {
  const [rodada, setRodada] = useState(0);
  return <Uma key={rodada} {...props} aoRepetir={() => setRodada(rodada + 1)} />;
}

function Uma({ modo, rival, aoSair, aoRepetir }: Props & { aoRepetir: () => void }) {
  const nome = NOMES[modo];
  const temRelogio = modo !== 'sobrevivencia';
  const [passos, setPassos] = useState<PassoDoRival[]>([]);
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

  const ratingDoRival = rival?.rating;
  useEffect(() => {
    let vale = true;
    escolherSubindo().then(
      (f) => {
        if (!vale) return;
        setFila(f);
        if (ratingDoRival !== undefined) {
          setPassos(
            simularRival(
              ratingDoRival,
              f.map((e) => e.rating),
            ),
          );
        }
        setAgora(Date.now());
        setFim(Date.now() + TEMPO_MS);
      },
      () => vale && setFalhou(true),
    );
    return () => {
      vale = false;
    };
  }, [ratingDoRival]);

  const certos = notas.filter(Boolean).length;
  const erros = notas.length - certos;
  const resta = fim - agora;
  const acabou = !!fila && (erros >= VIDAS || atual >= fila.length || (temRelogio && resta <= 0));

  useEffect(() => {
    if (!temRelogio || !fila || acabou) return;
    const tique = setInterval(() => setAgora(Date.now()), 250);
    return () => clearInterval(tique);
  }, [temRelogio, fila, acabou]);
  // Quem parou antes espera o rival gastar o tempo dele.
  const dele = placarDoRival(passos, acabou ? TEMPO_MS : TEMPO_MS - resta, VIDAS);
  const certosDoRival = dele.certos;

  useEffect(() => {
    if (!acabou || gravou.current) return;
    gravou.current = true;
    if (modo !== 'duelo') void gravarEvento({ tipo: 'corrida-terminada', modo, certos, erros });
    else if (rival) {
      void gravarEvento({
        tipo: 'duelo-terminado',
        rival: { personagem: rival.personagem.id, rating: rival.rating },
        certos,
        erros,
        certosDoRival,
      });
    }
  }, [acabou, modo, certos, erros, rival, certosDoRival]);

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
            <p className="grande">{rival ? `${certos} a ${certosDoRival}` : certos}</p>
            {rival ? (
              <p>
                {certos === certosDoRival
                  ? `Empate com ${rival.personagem.nome}.`
                  : certos > certosDoRival
                    ? `Você venceu ${rival.personagem.nome}.`
                    : `${rival.personagem.nome} venceu.`}
              </p>
            ) : (
              <p>
                {certos === 1 ? 'resolvido' : 'resolvidos'}. Sua melhor marca é{' '}
                {Math.max(recorde ?? 0, certos)}.
              </p>
            )}
            {erros > 0 && <p>Os que você errou voltam na revisão.</p>}
          </>
        )}
        {(falhou || fila) && (
          <button type="button" className="b forte" onClick={aoRepetir}>
            {rival && !falhou ? 'Revanche' : 'Tentar de novo'}
          </button>
        )}
        {aoSair && (
          <button type="button" className="b" onClick={aoSair}>
            Outro rival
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
          {rival && (
            <div>
              <dt>{rival.personagem.nome}</dt>
              <dd>{dele.erros >= VIDAS ? `${dele.certos}, parou` : dele.certos}</dd>
            </div>
          )}
          {temRelogio && (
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
      aoSair={aoSair ?? (() => irPara('treinar'))}
    />
  );
}
