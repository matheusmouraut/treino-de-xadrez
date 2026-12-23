import { AULAS } from '@xadrez/content';
import { Partida, TEMAS } from '@xadrez/core';
import { decorado, VOLTAS } from '@xadrez/srs';
import { Azulejo } from '@xadrez/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { banco } from '../dados/banco.ts';
import { completarErros } from '../revisao/provar.ts';
import { Miniatura } from '../tabuleiro/Tabuleiro.tsx';
import { forcaTatica } from '../treino/dados.ts';
import { cicloAtual, estadoDe } from '../treino/ciclos.ts';
import { calmas, exemplosDeTema } from '../treino/extras.ts';

/** A posição do primeiro exemplo de cada tema, já na vez de quem resolve. */
async function posicoes() {
  const pares = await Promise.all(
    Object.keys(TEMAS).map(async (id) => {
      const calma = id === 'posicao-calma';
      const e = calma ? (await calmas())[0] : (await exemplosDeTema(id))[0];
      if (!e) return null;
      const fen = calma ? e.fen : Partida.deLances(e.lances.slice(0, 1), e.fen).fen;
      return [id, { fen, cor: e.cor }] as const;
    }),
  );
  return new Map(pares.filter((p) => p !== null));
}

export function Treinar() {
  useEffect(() => void completarErros(), []);
  const [fens, setFens] = useState<Awaited<ReturnType<typeof posicoes>>>();
  useEffect(() => {
    let vale = true;
    void posicoes().then((p) => vale && setFens(p));
    return () => {
      vale = false;
    };
  }, []);
  const dados = useLiveQuery(async () => {
    const [todos, forca, eventos, ciclo] = await Promise.all([
      banco.cartoes.toArray(),
      forcaTatica(),
      banco.eventos.where('tipo').equals('exercicio-feito').toArray(),
      cicloAtual(),
    ]);
    const agora = Date.now();
    const cartoes = todos.filter((c) => c.tipo !== 'final');
    const vencem = cartoes.filter((c) => c.memoria.vence <= agora);
    const porTema = new Map<string, { feitos: number; certos: number }>();
    for (const e of eventos) {
      if (e.tipo !== 'exercicio-feito') continue;
      if (['final', 'abertura', 'corrida', 'ciclo'].includes(e.modo)) continue;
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
      volta: ciclo && estadoDe(ciclo).ativo ? estadoDe(ciclo).numero : null,
    };
  }, []);
  if (!dados || !fens) return <p className="pagina">Abrindo</p>;
  const { vencem, erros, total, decorados, forca, porTema, volta } = dados;
  return (
    <div className="com-faixa">
      <div className="faixa baixa" aria-hidden="true">
        <Azulejo tipo="cavalo" colunas={18} linhas={2} />
      </div>
      <div className="pagina treinar">
        <header>
          <h1>Treinar</h1>
          <p>Resolva, erre, entenda o motivo. O que você errar volta na hora certa.</p>
        </header>
        <a className="porta" href="#/treinar/misto">
          <span>
            <b>Tática misturada</b>
            <span>
              10 posições perto de {Math.round(forca.rating / 50) * 50}. Em algumas não há nada para
              ganhar.
            </span>
          </span>
          <span className="b forte">Começar</span>
        </a>
        <section aria-labelledby="memoria">
          <h2 id="memoria">Memória</h2>
          <ul className="lista curta">
            <li>
              <a href="#/treinar/revisao">
                <span>
                  <b>Revisão</b>
                  <span className="suave">
                    {vencem
                      ? 'Está na hora de rever.'
                      : total
                        ? 'Nada vence agora.'
                        : 'O que você errar ou estudar volta aqui.'}
                    {total > 0 && ` ${decorados} de ${total} já decorados.`}
                  </span>
                </span>
                <span className="conta">{vencem}</span>
              </a>
            </li>
            <li>
              <a href="#/treinar/erros">
                <span>
                  <b>Seus erros</b>
                  <span className="suave">
                    {erros
                      ? `${erros} ${erros === 1 ? 'posição' : 'posições'} das suas partidas para acertar desta vez.`
                      : 'Posições das suas partidas analisadas.'}
                  </span>
                </span>
                <span className="conta">{erros}</span>
              </a>
            </li>
          </ul>
        </section>
        <section aria-labelledby="ritmo">
          <h2 id="ritmo">Outros jeitos</h2>
          <ul className="lista curta">
            <li>
              <a href="#/treinar/dia">
                <span>
                  <b>Exercício do dia</b>
                  <span className="suave">
                    Uma posição por dia, de segunda fácil a domingo difícil.
                  </span>
                </span>
              </a>
            </li>
            <li>
              <a href="#/treinar/duelo">
                <span>
                  <b>Duelo de táticas</b>
                  <span className="suave">
                    Contra um rival, nas mesmas posições. Não conta no mapa.
                  </span>
                </span>
              </a>
            </li>
            <li>
              <a href="#/treinar/visao">
                <span>
                  <b>Visão do tabuleiro</b>
                  <span className="suave">
                    Casas, cores e o caminho do cavalo, um minuto por vez.
                  </span>
                </span>
              </a>
            </li>
            <li>
              <a href="#/treinar/mates">
                <span>
                  <b>Padrões de mate</b>
                  <span className="suave">16 desenhos para reconhecer na hora, com exemplos.</span>
                </span>
              </a>
            </li>
            <li>
              <a href="#/treinar/ciclos">
                <span>
                  <b>Ciclos</b>
                  <span className="suave">
                    {volta
                      ? `Você está na volta ${volta} de ${VOLTAS}.`
                      : 'O mesmo conjunto, cada vez mais rápido, até reconhecer sem calcular.'}
                  </span>
                </span>
              </a>
            </li>
            <li>
              <a href="#/treinar/corrida">
                <span>
                  <b>Corrida</b>
                  <span className="suave">
                    Três minutos, cada vez mais difícil. Não conta no mapa.
                  </span>
                </span>
              </a>
            </li>
            <li>
              <a href="#/treinar/sobrevivencia">
                <span>
                  <b>Sobrevivência</b>
                  <span className="suave">
                    Sem relógio, até o terceiro erro. Não conta no mapa.
                  </span>
                </span>
              </a>
            </li>
          </ul>
        </section>
        <section aria-labelledby="temas">
          <h2 id="temas">Aprender um tema</h2>
          <ul className="lista">
            {Object.entries(TEMAS).map(([id, nome]) => {
              const t = porTema.get(id);
              const p = fens.get(id);
              return (
                <li key={id}>
                  <a href={`#/licao/tema/${id}`}>
                    {p && <Miniatura fen={p.fen} orientacao={p.cor} />}
                    <span>
                      <b>{nome}</b>
                      <span className="suave">{AULAS[id]?.oque}</span>
                      {t && (
                        <span className="progresso">
                          {t.certos} de {t.feitos} de primeira
                        </span>
                      )}
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
