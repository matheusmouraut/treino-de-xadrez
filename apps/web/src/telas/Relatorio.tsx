import {
  HABILIDADES,
  lerRelatorio,
  medirPrevisao,
  PREVISOES_MINIMAS,
  provasDosEventos,
  sondagensDe,
  temaDaSemana,
} from '@xadrez/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { banco } from '../dados/banco.ts';
import { contar } from '../textos.ts';
import { faixaDe, mudouPara } from './Descoberta.tsx';
import { ESTADOS } from './Mapa.tsx';
import { motivos } from './Tema.tsx';

/** Os últimos 30 dias: o que a pessoa fez, o que mudou no mapa e o que vem agora. */
export function Relatorio() {
  const dados = useLiveQuery(async () => {
    const eventos = await banco.eventos.toArray();
    const agora = Date.now();
    return {
      r: lerRelatorio(eventos, agora),
      medidas: sondagensDe(eventos),
      previsao: medirPrevisao(provasDosEventos(eventos)),
      tema: temaDaSemana(eventos, agora),
    };
  }, []);
  if (!dados) return <p className="pagina">Abrindo</p>;
  const { r, medidas, previsao, tema } = dados;
  const [antes, depois] = [medidas.at(-2), medidas.at(-1)];
  const numeros: [string, string][] = [
    ['Dias de estudo', `${r.dias}`],
    ['Partidas', `${r.partidas}`],
    ['Posições', r.exercicios ? `${r.exercicios}, ${r.certos} de primeira` : '0'],
    ['Tempo em posições', contar(r.minutos, 'minuto', 'minutos')],
    ['Aulas', `${r.aulas}`],
  ];
  return (
    <div className="pagina relatorio">
      <header>
        <h1>Seus 30 dias</h1>
        <p>O que você fez, o que mudou e o que vem agora.</p>
      </header>
      <section aria-labelledby="feito">
        <h2 id="feito">O que você fez</h2>
        <dl>
          {numeros.map(([nome, valor]) => (
            <div key={nome}>
              <dt>{nome}</dt>
              <dd>{valor}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section aria-labelledby="mudou">
        <h2 id="mudou">O que mudou no mapa</h2>
        {r.mudancas.length ? (
          <ul className="mudancas">
            {r.mudancas.map((m) => (
              <li key={m.habilidade}>
                <b>{HABILIDADES[m.habilidade].nome}</b>
                <span>
                  de {ESTADOS[m.de].toLowerCase()} para <b>{ESTADOS[m.para].toLowerCase()}</b>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p>
            Nada mudou ainda. O mapa só se mexe com provas de dias diferentes, de partidas
            analisadas ou de treino.
          </p>
        )}
      </section>
      <section aria-labelledby="medida">
        <h2 id="medida">Nível em posições</h2>
        {depois ? (
          <p>
            Sua medida: {faixaDe(depois)}.{' '}
            {antes ? mudouPara(antes, depois) : 'A conferência mensal vai dizer se isso muda.'}
          </p>
        ) : (
          <p>
            Ainda sem medida. <a href="#/descoberta">Fazer a descoberta</a>
          </p>
        )}
      </section>
      <section aria-labelledby="agora">
        <h2 id="agora">O que vem agora</h2>
        <p>
          <b>{HABILIDADES[tema.habilidade].nome}.</b> {motivos(tema)}
        </p>
        <a className="b forte" href="#/tema">
          Abrir o tema da semana
        </a>
      </section>
      <section aria-labelledby="confianca">
        <h2 id="confianca">Dá para confiar no mapa?</h2>
        <p className="texto">
          {previsao.total < PREVISOES_MINIMAS
            ? `Ainda não sei. Preciso de ${PREVISOES_MINIMAS} previsões para conferir, e tenho ${previsao.total}.`
            : previsao.mapa < previsao.unico
              ? `Nas últimas ${previsao.total} vezes, separar por habilidade previu seus acertos melhor que um rating único.`
              : `Nas últimas ${previsao.total} vezes, separar por habilidade não previu seus acertos melhor que um rating único. Use o mapa como pista.`}
        </p>
      </section>
    </div>
  );
}
