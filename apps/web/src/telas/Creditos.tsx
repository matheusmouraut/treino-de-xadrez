import { CREDITOS_DAS_FOTOS, personagemPorId } from '@xadrez/content';
import { Retrato } from '../tabuleiro/Retrato.tsx';

export function Creditos() {
  return (
    <div className="pagina">
      <h1>Sobre os mestres</h1>
      <p className="texto">
        Os adversários com foto jogam as aberturas que cada mestre jogou muito, com um ajuste de
        estilo na escolha dos lances, na força que você escolher. Acima de 2200, só as aberturas
        mudam. Eles não são as pessoas das fotos, e elas não têm ligação com este app nem o apoiam.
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
