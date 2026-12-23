import { type Categoria, pontos } from '@xadrez/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import app from '../../../../config/app.json';
import { apagarTudo, banco, partidaDe } from '../dados/banco.ts';
import { exportarPgn, exportarTudo, nomeDoRival } from '../dados/exportar.ts';
import { instalarPeloMenu, useInstalar } from '../instalar.ts';
import { COM_CONTAS, useEmJogo } from '../pessoas/configuracao.ts';
import { irPara } from '../rotas.ts';
import { Mapa } from './Mapa.tsx';
import { Miniatura } from '../tabuleiro/Tabuleiro.tsx';
import {
  dataCurta,
  EXPERIENCIAS,
  INCOMODOS,
  lancesCheios,
  OBJETIVOS,
  textoDoFim,
} from '../textos.ts';

const POR_VEZ = 10;
const ORDEM: Categoria[] = ['bala', 'blitz', 'rápida', 'clássica', 'sem relógio'];

export function Perfil() {
  const [quantas, setQuantas] = useState(POR_VEZ);
  const instalar = useInstalar();
  const emJogo = useEmJogo();
  const dialogo = useRef<HTMLDialogElement>(null);
  const dados = useLiveQuery(async () => {
    const [partidas, total, forcas, perfil] = await Promise.all([
      banco.partidas.orderBy('atualizada').reverse().limit(quantas).toArray(),
      banco.partidas.count(),
      banco.forcas.toArray(),
      banco.perfil.get('eu'),
    ]);
    return { partidas, total, forcas, respostas: perfil?.respostas ?? {} };
  }, [quantas]);
  if (!dados) return <p className="pagina">Abrindo</p>;

  const { partidas, total, forcas, respostas } = dados;
  const linhas: [string, string][] = [
    ['Objetivo', respostas.objetivo ? OBJETIVOS[respostas.objetivo] : ''],
    ['Experiência', respostas.experiencia ? EXPERIENCIAS[respostas.experiencia] : ''],
    ['Incomoda', (respostas.incomodos ?? []).map((i) => INCOMODOS[i]).join('. ')],
    ['Tempo por dia', respostas.minutosPorDia ? `${respostas.minutosPorDia} minutos` : ''],
    [
      'Rating de fora',
      respostas.ratingDeFora
        ? `${respostas.ratingDeFora.valor}, ${respostas.ratingDeFora.onde}`
        : '',
    ],
  ];

  return (
    <div className="pagina perfil">
      <header>
        <h1>Perfil</h1>
        <a className="b" href="#/aparencia">
          Aparência e tabuleiro
        </a>
        <a className="b" href="#/conquistas">
          Conquistas
        </a>
        <a className="b" href="#/relatorio">
          Seus 30 dias
        </a>
      </header>

      <Mapa />

      <section aria-labelledby="suas-partidas">
        <h2 id="suas-partidas">Partidas</h2>
        {total > 0 && (
          <a className="b" href="#/estatisticas">
            Ver estatísticas
          </a>
        )}
        <a className="b" href="#/importar">
          Importar do Chess.com, Lichess ou PGN
        </a>
        {total === 0 ? (
          <p>
            Nenhuma partida ainda. <a href="#/jogar">Jogar a primeira</a>
          </p>
        ) : (
          <ul className="partidas">
            {partidas.map((registro) => {
              const p = registro.fim && pontos(registro.fim.resultado, registro.cor);
              return (
                <li key={registro.id}>
                  <a href={`#/${registro.fora ? 'revisao' : 'partida'}/${registro.id}`}>
                    <Miniatura fen={partidaDe(registro).fen} orientacao={registro.cor} />
                    <span>
                      <b>{nomeDoRival(registro)}</b>
                      <span data-pontos={p ?? undefined}>
                        {registro.fim ? textoDoFim(registro.fim, registro.cor) : 'Em andamento'}
                      </span>
                      <span className="suave">
                        {lancesCheios(registro.lances.length)}, {dataCurta(registro.atualizada)}
                      </span>
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        )}
        {total > partidas.length && (
          <button type="button" className="b" onClick={() => setQuantas(quantas + POR_VEZ)}>
            Mostrar mais
          </button>
        )}
      </section>

      <div className="lateral">
        {(instalar || instalarPeloMenu()) && (
          <section aria-labelledby="instalar">
            <h2 id="instalar">Instalar no aparelho</h2>
            <p>
              {instalar
                ? 'Abre em tela cheia e joga sem internet.'
                : 'No menu Compartilhar, toque em Adicionar à Tela de Início.'}
            </p>
            {instalar && (
              <button type="button" className="b" onClick={instalar}>
                Instalar
              </button>
            )}
          </section>
        )}
        <section aria-labelledby="sobre-voce">
          <h2 id="sobre-voce">O que você me contou</h2>
          <dl>
            {linhas.map(([nome, valor]) => (
              <div key={nome}>
                <dt>{nome}</dt>
                <dd className={valor ? '' : 'suave'}>{valor || 'Sem resposta'}</dd>
              </div>
            ))}
          </dl>
          <a className="b" href="#/conversa">
            Mudar respostas
          </a>
        </section>

        {forcas.length > 0 && (
          <section aria-labelledby="forca">
            <h2 id="forca">Força de jogo</h2>
            <p className="suave">
              Serve para escolher adversário no Automático. Não mede o que você sabe.
            </p>
            <dl>
              {ORDEM.flatMap((tipo) => forcas.filter((f) => f.categoria === tipo)).map((f) => (
                <div key={f.categoria}>
                  <dt>{f.categoria}</dt>
                  <dd>
                    entre {Math.max(0, Math.round((f.rating - 2 * f.desvio) / 10) * 10)} e{' '}
                    {Math.round((f.rating + 2 * f.desvio) / 10) * 10}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        <section aria-labelledby="seus-dados">
          <h2 id="seus-dados">Seus dados</h2>
          {COM_CONTAS ? (
            <p>
              Ficam neste aparelho e, se você criar uma conta, também no servidor.{' '}
              <a href="#/conta">Conta</a>
            </p>
          ) : (
            <p>Ficam só neste aparelho.</p>
          )}
          <div className="opcoes">
            <button
              type="button"
              className="b"
              disabled={!total}
              onClick={() => void exportarPgn()}
            >
              Baixar partidas em PGN
            </button>
            <button type="button" className="b" onClick={() => void exportarTudo()}>
              Baixar tudo
            </button>
            <button
              type="button"
              className="b"
              // Apagaria também quem a pessoa é na partida que está correndo.
              disabled={!!emJogo}
              onClick={() => dialogo.current?.showModal()}
            >
              Apagar tudo
            </button>
          </div>
        </section>

        <section aria-labelledby="sobre-o-app">
          <h2 id="sobre-o-app">Sobre o app</h2>
          <p>
            Software livre, sob a AGPL-3.0. Os adversários usam o Maia-3 e o Stockfish. O tabuleiro
            é o chessground, da equipe do Lichess.
          </p>
          <div className="opcoes">
            <a className="b" href={app.codigo}>
              Código-fonte
            </a>
            <a className="b" href="./licencas.txt">
              Licenças
            </a>
          </div>
        </section>
      </div>

      <dialog ref={dialogo} className="menu" aria-labelledby="apagar">
        <form method="dialog">
          <h2 id="apagar">Apagar tudo deste aparelho?</h2>
          <p>Partidas, respostas e força de jogo. Não dá para recuperar.</p>
          <button className="b">Manter</button>
          <button className="b forte" onClick={() => void apagarTudo().then(() => irPara('jogar'))}>
            Apagar tudo
          </button>
        </form>
      </dialog>
    </div>
  );
}
