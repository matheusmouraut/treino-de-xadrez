import { useEffect, useState } from 'react';
import { Miniatura } from '../tabuleiro/Tabuleiro.tsx';
import { buscarConceitos, buscarNosLivros, type TrechoAchado } from './busca.ts';
import { CONCEITOS } from './conceitos.ts';
import { Trecho } from './Trecho.tsx';

export function Conceitos() {
  const [filtro, setFiltro] = useState('');
  const achados = filtro.trim() ? buscarConceitos(filtro, 20) : CONCEITOS;
  return (
    <div className="pagina">
      <header>
        <p>
          <a href="#/biblioteca">Biblioteca</a>
        </p>
        <h1>Enciclopédia</h1>
        <p>O que cada ideia quer dizer, onde praticar e onde ela aparece nos livros.</p>
      </header>
      <label className="entrada">
        Procurar um conceito
        <input
          type="search"
          value={filtro}
          onChange={(e) => setFiltro(e.target.value)}
          placeholder="Por exemplo: oposição"
        />
      </label>
      <p role="status" className="suave">
        {achados.length
          ? `${achados.length} ${achados.length === 1 ? 'verbete' : 'verbetes'}`
          : 'Nenhum verbete. A busca da biblioteca também olha dentro dos livros.'}
      </p>
      <ul className="lista curta">
        {achados.map((c) => (
          <li key={c.id}>
            <a href={`#/biblioteca/conceito/${c.id}`}>
              <span>
                <b>{c.nome}</b>
                <span className="suave">
                  {c.tipo}. {c.definicao}
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Conceito({ id }: { id: string }) {
  const conceito = CONCEITOS.find((c) => c.id === id);
  const procurar = conceito?.procurar;
  const [trechos, setTrechos] = useState<TrechoAchado[] | null>(null);
  const [falhou, setFalhou] = useState(false);
  useEffect(() => {
    if (!procurar) return;
    let vale = true;
    buscarNosLivros(procurar, 3).then(
      (t) => vale && setTrechos(t),
      () => vale && setFalhou(true),
    );
    return () => {
      vale = false;
    };
  }, [procurar]);
  if (!conceito) {
    return (
      <div className="pagina">
        <h1>Verbete não encontrado</h1>
        <a className="b" href="#/biblioteca/conceitos">
          Voltar para a enciclopédia
        </a>
      </div>
    );
  }
  return (
    <div className="pagina verbete">
      <header>
        <p>
          <a href="#/biblioteca/conceitos">Enciclopédia</a>
        </p>
        <h1>{conceito.nome}</h1>
        <p className="suave">{conceito.tipo}</p>
        <p className="texto">{conceito.definicao}</p>
      </header>
      {conceito.exemplo && (
        <Miniatura fen={conceito.exemplo.fen} orientacao={conceito.exemplo.cor} />
      )}
      <div className="atalhos">
        <a className="b forte" href={conceito.aula}>
          Ver a aula
        </a>
        {conceito.treino && (
          <a className="b" href={conceito.treino.href}>
            {conceito.treino.nome}
          </a>
        )}
      </div>
      <section aria-labelledby="nos-livros">
        <h2 id="nos-livros">Nos livros</h2>
        {falhou ? (
          <p role="alert">Não consegui abrir os livros. Confira a internet.</p>
        ) : !trechos ? (
          <p>Procurando</p>
        ) : trechos.length ? (
          <ul className="trechos">
            {trechos.map((t) => (
              <Trecho key={t.id} trecho={t} pergunta={conceito.procurar} />
            ))}
          </ul>
        ) : (
          <p>Os livros da estante não falam disto.</p>
        )}
      </section>
    </div>
  );
}
