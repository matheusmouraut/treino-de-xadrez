import { type Conquista, type GrupoDeConquista, lerConquistas, sequencia } from '@xadrez/core';
import { decorado } from '@xadrez/srs';
import { useLiveQuery } from 'dexie-react-hooks';
import { banco } from '../dados/banco.ts';
import { lerEstatisticas } from '../dados/estatisticas.ts';
import { contar } from '../textos.ts';

const GRUPOS: GrupoDeConquista[] = ['Constância', 'Jogar', 'Treinar', 'Estudar'];

async function ler() {
  const [eventos, cartoes, { geniais }] = await Promise.all([
    banco.eventos.toArray(),
    banco.cartoes.toArray(),
    lerEstatisticas('todas'),
  ]);
  const agora = Date.now();
  const lista = lerConquistas(
    {
      eventos,
      decorados: cartoes.filter((c) => decorado(c.memoria)).length,
      linhasEstudadas: cartoes.filter((c) => c.tipo === 'abertura').length,
      geniais: geniais.length,
    },
    agora,
  );
  return { lista, dias: sequencia(eventos, agora) };
}

export function Conquistas() {
  const dados = useLiveQuery(ler, []);
  if (!dados) return <p className="pagina">Abrindo</p>;
  const { lista, dias } = dados;
  const feitas = lista.filter((c) => c.atual >= c.alvo).length;
  return (
    <div className="pagina conquistas">
      <header>
        <h1>Conquistas</h1>
        <p>
          {feitas} de {lista.length}. <a href="#/perfil">Voltar ao Perfil</a>
        </p>
      </header>
      <dl className="pares">
        <div>
          <dt>Sequência atual</dt>
          <dd>{contar(dias.atual, 'dia', 'dias')}</dd>
        </div>
        <div>
          <dt>Maior sequência</dt>
          <dd>{contar(dias.melhor, 'dia', 'dias')}</dd>
        </div>
        <div>
          <dt>Dias com xadrez</dt>
          <dd>{dias.dias}</dd>
        </div>
      </dl>
      {GRUPOS.map((grupo, i) => (
        <section key={grupo} aria-labelledby={`c-${i}`}>
          <h2 id={`c-${i}`}>{grupo}</h2>
          <ul>
            {lista
              .filter((c) => c.grupo === grupo)
              .map((c) => (
                <Uma key={c.id} conquista={c} />
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Uma({ conquista: { nome, como, atual, alvo } }: { conquista: Conquista }) {
  const feita = atual >= alvo;
  return (
    <li data-feita={feita}>
      <i data-estado={feita ? 'firme' : 'nao-sei'} aria-hidden="true" />
      <div>
        <b>{nome}</b>
        <span className="suave">{como}</span>
        {!feita && alvo > 1 && <progress value={atual} max={alvo} aria-label={nome} />}
      </div>
      <span className="valor">{feita ? 'Feita' : `${atual} de ${alvo}`}</span>
    </li>
  );
}
