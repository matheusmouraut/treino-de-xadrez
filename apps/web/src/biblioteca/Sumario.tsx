import { ESTANTE, type SecaoDoLivro } from '@xadrez/content';
import { useLiveQuery } from 'dexie-react-hooks';
import { banco } from '../dados/banco.ts';
import { irPara } from '../rotas.ts';
import { contar } from '../textos.ts';
import { apagarMeuLivro, ehProprio, enderecoDa } from './dados.ts';

export function Sumario({ id }: { id: string }) {
  const daEstante = ESTANTE.find((e) => e.ficha.id === id);
  const dados = useLiveQuery(async () => {
    const [leitura, meu] = await Promise.all([
      banco.leituras.get(id),
      ehProprio(id) ? banco.meusLivros.get(id) : undefined,
    ]);
    return { leitura, meu };
  }, [id]);
  if (!dados) return <p className="pagina">Abrindo</p>;
  const { leitura, meu } = dados;
  const ficha = daEstante?.ficha;
  const titulo = ficha?.titulo ?? meu?.titulo;
  const secoes = daEstante?.secoes ?? meu?.conteudo.secoes ?? [];
  if (!titulo) {
    return (
      <div className="pagina">
        <h1>Livro não encontrado</h1>
        <a className="b" href="#/biblioteca">
          Voltar para a biblioteca
        </a>
      </div>
    );
  }
  const lidas = new Set(leitura?.lidas);
  const capitulos = Map.groupBy(secoes, (s) => s.capitulo);
  const parada = secoes.find((s) => s.id === leitura?.secao);
  const primeira = secoes[0];
  return (
    <div className="pagina sumario">
      <header>
        <p>
          <a href="#/biblioteca">Biblioteca</a>
        </p>
        <h1>{titulo}</h1>
        {ficha && (
          <p>
            {ficha.autor}, {ficha.ano}
          </p>
        )}
        {parada && leitura ? (
          <a className="b forte" href={enderecoDa(id, parada.id, leitura.bloco)}>
            Continuar: {parada.titulo}
          </a>
        ) : (
          primeira && (
            <a className="b forte" href={enderecoDa(id, primeira.id)}>
              Começar a ler
            </a>
          )
        )}
        {lidas.size > 0 && (
          <p>
            {contar(lidas.size, 'seção lida', 'seções lidas')} de {secoes.length}
          </p>
        )}
      </header>
      {[...capitulos].map(([capitulo, delas], i) => (
        <section key={capitulo} aria-labelledby={`cap-${i}`}>
          <h2 id={`cap-${i}`}>{capitulo || 'Seções'}</h2>
          <ul className="lista curta">
            {delas.map((s) => (
              <Linha key={s.id} livro={id} secao={s} lida={lidas.has(s.id)} />
            ))}
          </ul>
        </section>
      ))}
      {ficha && (
        <section aria-labelledby="sobre">
          <h2 id="sobre">Sobre esta edição</h2>
          <dl className="ficha">
            <dt>Título original</dt>
            <dd>{ficha.original}</dd>
            <dt>Edição</dt>
            <dd>
              {ficha.edicao}. <a href={ficha.origem}>Ver a fonte</a>
            </dd>
            <dt>Tradução</dt>
            <dd>
              A tradução é {ficha.traducao.replace(/^tradução /, '')}. O original em inglês está em
              cada seção.
            </dd>
            <dt>Diagramas e lances</dt>
            <dd>
              Conferidos por programa: cada lance é legal na posição do livro. Nenhuma pessoa
              conferiu ainda.
            </dd>
            <dt>Direitos no Brasil</dt>
            <dd>{ficha.brasil}</dd>
            <dt>Direitos nos Estados Unidos</dt>
            <dd>{ficha.eua}</dd>
          </dl>
        </section>
      )}
      {meu && (
        <section aria-labelledby="arquivo">
          <h2 id="arquivo">Este arquivo</h2>
          <p>Ele só existe neste aparelho. Apagar tira também o que você marcou nele.</p>
          <button
            type="button"
            className="b"
            onClick={() => void apagarMeuLivro(id).then(() => irPara('biblioteca'))}
          >
            Apagar da biblioteca
          </button>
        </section>
      )}
    </div>
  );
}

function Linha(props: { livro: string; secao: SecaoDoLivro; lida: boolean }) {
  const { secao } = props;
  return (
    <li>
      <a href={enderecoDa(props.livro, secao.id)}>
        <span>
          <b>{secao.titulo}</b>
          {secao.detalhe && <span className="suave">{secao.detalhe}</span>}
        </span>
        {props.lida && <span className="lida">Lida ✓</span>}
      </a>
    </li>
  );
}
