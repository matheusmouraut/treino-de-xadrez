import {
  aproveitamento,
  type Cor,
  type Estatisticas as Dados,
  jogadas,
  type Motivo,
  type Peca,
  paraPortugues,
  type Placar,
} from '@xadrez/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { type Filtro, lerEstatisticas } from '../dados/estatisticas.ts';
import { CLASSES, ORDEM } from '../revisao/classes.ts';
import { Selo } from '../revisao/Selo.tsx';
import { contar, dataCurta } from '../textos.ts';
import { Analisar } from './Mapa.tsx';

/** Com menos que isto, a porcentagem engana. Mostra só a contagem. */
const MINIMO = 5;
const FILTROS: Record<Filtro, string> = {
  todas: 'Todas',
  bots: 'Contra os bots',
  fora: 'Contra pessoas',
};
const FASES = { abertura: 'Abertura', meio: 'Meio-jogo', final: 'Final' };
const PECAS: Record<Peca, string> = {
  pawn: 'Peões',
  knight: 'Cavalos',
  bishop: 'Bispos',
  rook: 'Torres',
  queen: 'Dama',
  king: 'Rei',
};
const LADOS: Record<Cor, string> = { white: 'De brancas', black: 'De pretas' };
const MOTIVOS: Record<Motivo, string> = {
  mate: 'Xeque-mate',
  afogamento: 'Afogamento',
  'material insuficiente': 'Falta de material',
  repetição: 'Repetição',
  '50 lances': '50 lances',
  tempo: 'Tempo',
  desistência: 'Desistência',
  acordo: 'Acordo',
  'não informado': 'Não informado',
};
const inteiro = (n: number) => `${Math.round(n)}%`;

/** Vitórias, empates e derrotas em uma barra, sempre com os números escritos. */
export function BarraDePlacar({ placar }: { placar: Placar }) {
  const { vitorias, empates, derrotas } = placar;
  return (
    <span className="placar-em-barra">
      <span aria-hidden="true">
        {vitorias > 0 && <i data-de="vitoria" style={{ flexGrow: vitorias }} />}
        {empates > 0 && <i data-de="empate" style={{ flexGrow: empates }} />}
        {derrotas > 0 && <i data-de="derrota" style={{ flexGrow: derrotas }} />}
      </span>
      <span className="suave">
        {contar(vitorias, 'vitória', 'vitórias')}, {contar(empates, 'empate', 'empates')},{' '}
        {contar(derrotas, 'derrota', 'derrotas')}
      </span>
    </span>
  );
}

function Linha(props: { nome: string; placar: Placar; extra?: string }) {
  const n = jogadas(props.placar);
  return (
    <li>
      <b>{props.nome}</b>
      <span className="valor">{n >= MINIMO ? inteiro(aproveitamento(props.placar)) : ''}</span>
      <BarraDePlacar placar={props.placar} />
      {props.extra && <span className="suave">{props.extra}</span>}
    </li>
  );
}

export function Estatisticas() {
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [todas, setTodas] = useState(false);
  const dados = useLiveQuery(() => lerEstatisticas(filtro), [filtro]);
  if (!dados) return <p className="pagina">Somando as partidas</p>;
  const n = jogadas(dados.total);
  const aberturas = todas ? dados.porAbertura : dados.porAbertura.slice(0, 6);
  return (
    <div className="pagina estatisticas">
      <header>
        <h1>Estatísticas</h1>
        <p>
          O que as suas partidas mostram. As contas são deste aparelho e não mudam o seu mapa.{' '}
          <a href="#/perfil">Voltar ao Perfil</a>
        </p>
      </header>
      {dados.temFora && (
        <div className="opcoes" role="group" aria-label="Quais partidas">
          {(Object.keys(FILTROS) as Filtro[]).map((f) => (
            <button
              key={f}
              type="button"
              className="opcao"
              aria-pressed={f === filtro}
              onClick={() => setFiltro(f)}
            >
              {FILTROS[f]}
            </button>
          ))}
        </div>
      )}
      {n === 0 ? (
        <p>
          Nenhuma partida terminada ainda. <a href="#/jogar">Jogar</a> ou{' '}
          <a href="#/importar">importar</a>.
        </p>
      ) : (
        <>
          <section aria-labelledby="e-resultado">
            <h2 id="e-resultado">Resultados</h2>
            <ul className="medidas">
              <Linha nome={contar(n, 'partida', 'partidas')} placar={dados.total} />
              {(['white', 'black'] as const)
                .filter((c) => jogadas(dados.porCor[c]))
                .map((c) => (
                  <Linha key={c} nome={LADOS[c]} placar={dados.porCor[c]} />
                ))}
            </ul>
            <p className="suave">
              A porcentagem é de pontos: empate vale meio. Aparece a partir de {MINIMO} partidas.
            </p>
          </section>
          <Motivos dados={dados} />
          {dados.porAbertura.length > 0 && (
            <section aria-labelledby="e-aberturas">
              <h2 id="e-aberturas">Aberturas</h2>
              <ul className="medidas">
                {aberturas.map((a) => (
                  <Linha
                    key={a.cor + a.nome}
                    nome={`${a.nome}, ${LADOS[a.cor].toLowerCase()}`}
                    placar={a.placar}
                    {...(a.precisao !== null && {
                      extra: `Precisão média ${inteiro(a.precisao)}`,
                    })}
                  />
                ))}
              </ul>
              {dados.porAbertura.length > aberturas.length && (
                <button type="button" className="b" onClick={() => setTodas(true)}>
                  Mostrar as {dados.porAbertura.length}
                </button>
              )}
            </section>
          )}
          {dados.porHora.length > 1 && (
            <section aria-labelledby="e-hora">
              <h2 id="e-hora">Hora do dia</h2>
              <ul className="medidas">
                {dados.porHora.map((h) => (
                  <Linha key={h.nome} {...h} />
                ))}
              </ul>
            </section>
          )}
          {dados.faltam.length > 0 && (
            <section aria-labelledby="e-faltam">
              <h2 id="e-faltam">Falta analisar</h2>
              <p>As medidas abaixo só contam partidas analisadas pelo motor.</p>
              <Analisar fila={dados.faltam.slice(0, 20)} />
            </section>
          )}
          {dados.analisadas > 0 && <Analisadas dados={dados} />}
        </>
      )}
    </div>
  );
}

function Motivos({ dados }: { dados: Dados }) {
  const grupos = [
    ['Como você vence', dados.vitoriasPor],
    ['Como você perde', dados.derrotasPor],
  ] as const;
  return grupos.map(
    ([nome, motivos], i) =>
      motivos.length > 0 && (
        <section key={nome} aria-labelledby={`e-motivo-${i}`}>
          <h2 id={`e-motivo-${i}`}>{nome}</h2>
          <dl className="pares">
            {motivos.map(({ motivo, vezes }) => (
              <div key={motivo}>
                <dt>{MOTIVOS[motivo]}</dt>
                <dd>{vezes}</dd>
              </div>
            ))}
          </dl>
        </section>
      ),
  );
}

function Analisadas({ dados }: { dados: Dados }) {
  const { analisadas, evolucao, porFase, porPeca, classes, vantagem, aperto, geniais } = dados;
  const soma = (v: typeof evolucao) => v.reduce((a, e) => a + e.precisao, 0) / v.length;
  const recentes = evolucao.slice(-10);
  const antes = evolucao.slice(-20, -10);
  // Peça que quase não se moveu não entra na comparação.
  const pecas = porPeca.filter((p) => p.lances >= 10);
  return (
    <>
      <section aria-labelledby="e-precisao">
        <h2 id="e-precisao">Precisão</h2>
        <p className="numero">{inteiro(soma(recentes))}</p>
        <p>
          Média das {contar(recentes.length, 'última analisada', 'últimas analisadas')}.
          {antes.length >= MINIMO && ` Nas ${antes.length} anteriores, ${inteiro(soma(antes))}.`}
        </p>
        <ol className="evolucao" aria-label="Precisão por partida, da mais velha à mais nova">
          {evolucao.slice(-20).map((e) => (
            <li key={e.id}>
              <a
                href={`#/revisao/${e.id}`}
                aria-label={`${dataCurta(e.quando)}, ${inteiro(e.precisao)}`}
              >
                <i style={{ height: `${Math.max(4, e.precisao)}%` }} />
              </a>
            </li>
          ))}
        </ol>
        <p className="suave">
          {contar(analisadas, 'partida analisada', 'partidas analisadas')}. Toque em uma barra para
          abrir a revisão.
        </p>
      </section>
      {porFase.length > 0 && (
        <section aria-labelledby="e-fases">
          <h2 id="e-fases">Fases da partida</h2>
          <dl className="pares">
            {porFase.map((f) => (
              <div key={f.fase}>
                <dt>{FASES[f.fase]}</dt>
                <dd>
                  {contar(f.ruins, 'erro', 'erros')} em {contar(f.lances, 'lance', 'lances')}
                </dd>
              </div>
            ))}
          </dl>
          <p className="suave">
            Erro aqui é lance que perde mais de 10 pontos de chance. Lance de teoria não conta.
          </p>
        </section>
      )}
      {pecas.length > 0 && (
        <section aria-labelledby="e-pecas">
          <h2 id="e-pecas">Com que peça você erra</h2>
          <dl className="pares">
            {pecas.map((p) => (
              <div key={p.peca}>
                <dt>{PECAS[p.peca]}</dt>
                <dd>
                  {p.ruins} de {p.lances}, {inteiro((p.ruins / p.lances) * 100)}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <section aria-labelledby="e-vantagem">
        <h2 id="e-vantagem">Vantagem e aperto</h2>
        <dl className="pares">
          <div>
            <dt>Chegou a 80% de chance</dt>
            <dd>
              {vantagem.chegou ? `venceu ${vantagem.venceu} de ${vantagem.chegou}` : 'nenhuma vez'}
            </dd>
          </div>
          <div>
            <dt>Caiu a 20% de chance</dt>
            <dd>{aperto.chegou ? `salvou ${aperto.salvou} de ${aperto.chegou}` : 'nenhuma vez'}</dd>
          </div>
        </dl>
      </section>
      <section aria-labelledby="e-classes">
        <h2 id="e-classes">Seus lances</h2>
        <ul className="classes-somadas">
          {ORDEM.filter((c) => classes[c]).map((c) => (
            <li key={c}>
              <Selo classe={c} />
              <span>{CLASSES[c].nome}</span>
              <b>{classes[c]}</b>
            </li>
          ))}
        </ul>
      </section>
      {geniais.length > 0 && (
        <section aria-labelledby="e-geniais">
          <h2 id="e-geniais">Seus lances geniais</h2>
          <ul className="lista curta">
            {geniais.slice(0, 10).map((g) => (
              <li key={g.id + g.lance}>
                <a href={`#/revisao/${g.id}/${g.lance + 1}`}>
                  <span>
                    <b>
                      {Math.floor(g.lance / 2) + 1}
                      {g.lance % 2 ? '...' : '.'} {paraPortugues(g.san)}
                    </b>
                    <span className="suave">{dataCurta(g.quando)}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
