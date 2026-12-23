import { CREDITOS_DAS_FOTOS, personagemPorId } from '@xadrez/content';
import { Retrato } from '../tabuleiro/Retrato.tsx';

export function Creditos() {
  return (
    <div className="pagina">
      <h1>Sobre os mestres</h1>
      <p className="texto">
        Os adversários com foto jogam as aberturas com a frequência das partidas de cada mestre.
        Depois da abertura, jogam como alguém da força que você escolher. Testamos imitar também a
        escolha dos lances, e a medida mostrou que não ficava mais parecido. Eles não são as pessoas
        das fotos, e elas não têm ligação com este app nem o apoiam.
      </p>
      <p className="texto">
        As fotos são reais e vêm do Wikimedia Commons. Foram cortadas em quadrado, sem outra
        alteração.
      </p>
      <ul className="lista">
        {CREDITOS_DAS_FOTOS.map(({ id, autor, licenca, url }) => {
          const p = personagemPorId(id);
          return (
            p && (
              <li key={id}>
                <a href={url} target="_blank" rel="noreferrer">
                  <Retrato de={p} />
                  <span>
                    <b>{p.nome}</b>
                    <span className="suave">
                      {autor}. {licenca}
                    </span>
                  </span>
                </a>
              </li>
            )
          );
        })}
      </ul>
    </div>
  );
}
