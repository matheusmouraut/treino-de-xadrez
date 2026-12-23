import { MESTRES } from '@xadrez/content';
import { Retrato } from '../tabuleiro/Retrato.tsx';

export function Lista() {
  return (
    <div className="pagina">
      <header>
        <p>
          <a href="#/estudar">Estudar</a>
        </p>
        <h1>Mestres</h1>
        <p>O jeito de jogar de cada um, medido em partidas reais.</p>
      </header>
      <a className="porta" href="#/mestres/adivinhe">
        <span>
          <b>Adivinhe o lance</b>
          <span>Jogue uma partida pelo lado do mestre e compare os seus lances com os dele.</span>
        </span>
        <span className="b forte">Escolher partida</span>
      </a>
      <a className="porta" href="#/mestres/estilo">
        <span>
          <b>Encontre seu estilo</b>
          <span>O que as suas partidas têm em comum com as de algum mestre.</span>
        </span>
        <span className="b">Ver</span>
      </a>
      <section aria-labelledby="fichas">
        <h2 id="fichas">Fichas</h2>
        <ul className="lista">
          {MESTRES.map((m) => (
            <li key={m.id}>
              <a href={`#/mestres/${m.id}`}>
                <Retrato de={m} />
                <span>
                  <b>{m.nome}</b>
                  <span className="suave">{m.quem}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>
      <a href="#/creditos">Fotos e avisos</a>
    </div>
  );
}
