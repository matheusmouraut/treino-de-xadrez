import { personagensPara, type Personagem } from '@xadrez/content';
import { useEffect, useState } from 'react';
import { Retrato } from '../tabuleiro/Retrato.tsx';
import { forcaTatica } from '../treino/dados.ts';
import { Corrida } from './Corrida.tsx';

export type Rival = { personagem: Personagem; rating: number };
const NIVEIS = [
  { nome: 'Mais fácil', passo: -200 },
  { nome: 'No seu nível', passo: 0 },
  { nome: 'Mais difícil', passo: 200 },
];

/** Um personagem inventado por nível. Mestre não entra: não simulamos tática de gente real. */
function rivaisPerto(rating: number) {
  const usados = new Set<string>();
  return NIVEIS.flatMap(({ nome, passo }) => {
    const nivel = Math.min(2600, Math.max(400, Math.round((rating + passo) / 50) * 50));
    const inventados = personagensPara(nivel).filter((p) => !p.quem);
    const personagem = inventados.find((p) => !usados.has(p.id)) ?? inventados[0];
    if (!personagem) return [];
    usados.add(personagem.id);
    return [{ nivel: nome, personagem, rating: nivel }];
  });
}

export function Duelo() {
  const [rivais, setRivais] = useState<ReturnType<typeof rivaisPerto>>();
  const [rival, setRival] = useState<Rival | null>(null);
  useEffect(() => {
    let vale = true;
    void forcaTatica().then((f) => vale && setRivais(rivaisPerto(f.rating)));
    return () => {
      vale = false;
    };
  }, []);
  if (rival) return <Corrida modo="duelo" rival={rival} aoSair={() => setRival(null)} />;
  if (!rivais) return <p className="pagina">Abrindo</p>;
  return (
    <div className="pagina duelo">
      <header>
        <h1>Duelo de táticas</h1>
        <p>
          Os dois resolvem as mesmas posições por três minutos. Três erros encerram. Vence quem
          acertar mais.
        </p>
      </header>
      <ul className="lista curta">
        {rivais.map((r) => (
          <li key={r.nivel}>
            <button type="button" className="escolher" onClick={() => setRival(r)}>
              <Retrato de={r.personagem} />
              <span>
                <b>{r.personagem.nome}</b>
                <span className="suave">
                  {r.nivel}, {r.rating} em tática
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="suave">
        O rival é simulado: acerta conforme o nível dele e a dificuldade de cada posição. O duelo
        não conta no mapa.
      </p>
      <a className="b" href="#/treinar">
        Voltar para Treinar
      </a>
    </div>
  );
}
