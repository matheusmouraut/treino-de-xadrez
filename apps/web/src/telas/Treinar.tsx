import { TEMAS } from '@xadrez/core';
import { decorado } from '@xadrez/srs';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { banco } from '../dados/banco.ts';
import { completarErros } from '../revisao/provar.ts';
import { forcaTatica } from '../treino/dados.ts';

export function Treinar() {
  useEffect(() => void completarErros(), []);
  const dados = useLiveQuery(async () => {
    const [cartoes, forca, eventos] = await Promise.all([
      banco.cartoes.toArray(),
      forcaTatica(),
      banco.eventos.where('tipo').equals('exercicio-feito').toArray(),
    ]);
    const agora = Date.now();
    const vencem = cartoes.filter((c) => c.memoria.vence <= agora);
    const porTema = new Map<string, { feitos: number; certos: number }>();
    for (const e of eventos) {
      if (e.tipo !== 'exercicio-feito' || e.modo === 'final' || e.modo === 'abertura') continue;
      if (e.modo === 'corrida') continue;
      for (const h of e.habilidades) {
        const t = porTema.get(h) ?? { feitos: 0, certos: 0 };
        porTema.set(h, { feitos: t.feitos + 1, certos: t.certos + (e.acertou ? 1 : 0) });
      }
    }
    return {
      vencem: vencem.length,
      erros: vencem.filter((c) => c.tipo === 'erro').length,
      total: cartoes.length,
      decorados: cartoes.filter((c) => decorado(c.memoria)).length,
      forca,
      porTema,
    };
  }, []);
  if (!dados) return <p className="pagina">Abrindo</p>;
  const { vencem, erros, total, decorados, forca, porTema } = dados;
  return (
    <div className="pagina treinar">
      <h1>Treinar</h1>
      <div className="portas">
        <a className="porta forte" href="#/treinar/misto">
          <b>Tática misturada</b>
          <span>
            10 posições perto de {Math.round(forca.rating / 50) * 50}. Em algumas não há nada para
            ganhar.
          </span>
        </a>
        <a className="porta" href="#/treinar/revisao">
          <b>Revisão</b>
          <span>
            {vencem
              ? `${vencem} para rever agora.`
              : total
                ? 'Nada vence agora.'
                : 'O que você errar ou estudar volta aqui na hora certa.'}
            {total > 0 && ` ${decorados} de ${total} já decorados.`}
          </span>
        </a>
        <a className="porta" href="#/treinar/erros">
          <b>Seus erros</b>
          <span>
            {erros
              ? `${erros} ${erros === 1 ? 'posição' : 'posições'} das suas partidas para acertar desta vez.`
              : 'Posições das suas partidas analisadas.'}
          </span>
        </a>
      </div>
      <section aria-labelledby="ritmo">
        <h2 id="ritmo">Outros treinos</h2>
        <div className="portas">
          <a className="porta" href="#/treinar/mates">
            <b>Padrões de mate</b>
            <span>16 desenhos para reconhecer na hora.</span>
          </a>
          <a className="porta" href="#/treinar/corrida">
            <b>Corrida</b>
            <span>Três minutos, cada vez mais difícil. Não conta no mapa.</span>
          </a>
          <a className="porta" href="#/treinar/sobrevivencia">
            <b>Sobrevivência</b>
            <span>Sem relógio, até o terceiro erro. Não conta no mapa.</span>
          </a>
        </div>
      </section>
      <section aria-labelledby="temas">
        <h2 id="temas">Por tema</h2>
        <ul className="temas-de-treino">
          {Object.entries(TEMAS).map(([id, nome]) => {
            const t = porTema.get(id);
            return (
              <li key={id}>
                <a href={`#/treinar/${id}`}>
                  <b>{nome}</b>
                  <span className="suave">{t ? `${t.certos} de ${t.feitos} de primeira` : ''}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
