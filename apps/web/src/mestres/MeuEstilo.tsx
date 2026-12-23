import { personagemPorId, PARTIDAS_PARA_ESTILO, TEXTO_DO_TRACO } from '@xadrez/content';
import { Retrato } from '../tabuleiro/Retrato.tsx';
import { contar } from '../textos.ts';
import { lerMeuEstilo, useCarregado } from './dados.ts';
import { Marcas } from './Ficha.tsx';

const minuscula = (texto: string) => texto.charAt(0).toLowerCase() + texto.slice(1);

export function MeuEstilo() {
  const dados = useCarregado(lerMeuEstilo);
  if (dados === undefined) return <p className="pagina">Medindo as suas partidas</p>;
  const estilo = dados?.estilo;
  return (
    <div className="pagina">
      <header>
        <p>
          <a href="#/mestres">Mestres</a>
        </p>
        <h1>Encontre seu estilo</h1>
      </header>
      {!dados && <p role="alert">Não consegui abrir as medidas. Confira a internet.</p>}
      {dados && !estilo && (
        <>
          <p>
            Preciso de {PARTIDAS_PARA_ESTILO} partidas com 15 lances ou mais. Você tem{' '}
            {dados.partidas}.
          </p>
          <div className="atalhos">
            <a className="b forte" href="#/jogar">
              Jogar
            </a>
            <a className="b" href="#/importar">
              Importar partidas
            </a>
          </div>
        </>
      )}
      {dados && estilo && (
        <>
          <section aria-labelledby="meu">
            <h2 id="meu">O que há de seu</h2>
            {estilo.marcas.length ? (
              <Marcas
                marcas={estilo.marcas}
                perfil={estilo.perfil}
                base={estilo.base}
                grupo={`Jogadores a partir de ${estilo.faixa}`}
              />
            ) : (
              <p>Por enquanto, nada foge do que é comum na sua faixa.</p>
            )}
            <p className="suave">
              Medido em {contar(dados.partidas, 'partida', 'partidas')}, comparadas com partidas
              públicas do Lichess. Só aparece o que passa do acaso.
            </p>
          </section>
          <section aria-labelledby="parecidos">
            <h2 id="parecidos">Mestres para estudar</h2>
            {estilo.parecidos.length ? (
              <>
                <ul className="lista">
                  {estilo.parecidos.map(({ id, emComum }) => {
                    const m = personagemPorId(id);
                    return (
                      m && (
                        <li key={id}>
                          <a href={`#/mestres/${id}`}>
                            <Retrato de={m} />
                            <span>
                              <b>{m.nome}</b>
                              <span className="suave">
                                Em comum:{' '}
                                {emComum
                                  .map(({ traco, diferenca }) =>
                                    minuscula(
                                      TEXTO_DO_TRACO[traco][diferenca > 0 ? 'mais' : 'menos'],
                                    ),
                                  )
                                  .join(', ')}
                                .
                              </span>
                            </span>
                          </a>
                        </li>
                      )
                    );
                  })}
                </ul>
                <p className="suave">
                  É uma sugestão de estudo, não uma medida de força. Você foge da sua faixa para o
                  mesmo lado que eles fogem dos outros mestres.
                </p>
              </>
            ) : (
              <p>Ainda não sei. Nenhum traço seu combina com segurança com o de um mestre.</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
