import { personagensPara } from '@xadrez/content';
import { pontos, RATING_MAX, RATING_MIN } from '@xadrez/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { banco, forcaEm, partidaDe, type Registro } from '../dados/banco.ts';
import { nomeDoRival } from '../dados/exportar.ts';
import { novoRegistro } from '../jogo/controle.ts';
import { grupoDe } from '../jogo/simultanea.ts';
import { irPara } from '../rotas.ts';
import { Miniatura } from '../tabuleiro/Tabuleiro.tsx';
import { contar, textoDoFim } from '../textos.ts';

const QUANTAS = [3, 5, 8];
const centena = (n: number) =>
  Math.min(RATING_MAX, Math.max(RATING_MIN, Math.round(n / 100) * 100));

/** Rivais diferentes enquanto houver, em níveis próximos ao pedido. */
function montar(quantas: number, rating: number): Registro[] {
  const grupo = crypto.randomUUID();
  const usados = new Set<string>();
  return Array.from({ length: quantas }, (_, i) => {
    const nivel = centena(rating + ((i % 3) - 1) * 100);
    const lista = personagensPara(nivel);
    const livres = lista.filter((p) => !usados.has(p.id));
    const opcoes = livres.length ? livres : lista;
    const personagem = opcoes[Math.floor(Math.random() * opcoes.length)];
    usados.add(personagem?.id ?? '');
    return {
      ...novoRegistro({
        personagem: personagem?.id ?? '',
        rating: nivel,
        cor: 'white',
        ritmo: null,
        modo: 'livre',
      }),
      simultanea: { grupo, mesa: i + 1 },
    };
  });
}

export function NovaSimultanea() {
  const [quantas, setQuantas] = useState(3);
  const [passo, setPasso] = useState(-200);
  const forca = useLiveQuery(() => forcaEm('sem relógio'), []);
  if (!forca) return <p className="pagina">Abrindo</p>;
  const comecar = async () => {
    const partidas = montar(quantas, forca.rating + passo);
    await banco.partidas.bulkAdd(partidas);
    irPara(`jogar/simultanea/${partidas[0]?.simultanea?.grupo}`);
  };
  return (
    <div className="pagina jogar">
      <h1>Simultânea</h1>
      <p>
        Você contra vários ao mesmo tempo, de brancas e sem relógio. Jogou em uma mesa, passa para a
        próxima. Não muda a sua força.
      </p>
      <fieldset>
        <legend className="titulo">Mesas</legend>
        <div className="opcoes">
          {QUANTAS.map((n) => (
            <label key={n} className="opcao">
              <input
                type="radio"
                name="mesas"
                checked={n === quantas}
                onChange={() => setQuantas(n)}
              />
              {n}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="titulo">Rivais</legend>
        <div className="opcoes">
          {(
            [
              [-400, 'Bem mais fracos'],
              [-200, 'Mais fracos'],
              [0, 'No seu nível'],
            ] as const
          ).map(([valor, nome]) => (
            <label key={valor} className="opcao">
              <input
                type="radio"
                name="rivais"
                checked={valor === passo}
                onChange={() => setPasso(valor)}
              />
              {nome}
            </label>
          ))}
        </div>
      </fieldset>
      <button type="button" className="b forte grande" onClick={() => void comecar()}>
        Começar com {quantas} mesas
      </button>
      <a className="b" href="#/jogar">
        Voltar para Jogar
      </a>
    </div>
  );
}

export function MesasDaSimultanea({ grupo }: { grupo: string }) {
  const mesas = useLiveQuery(() => grupoDe(grupo), [grupo]);
  if (!mesas) return <p className="pagina">Abrindo</p>;
  const fechadas = mesas.flatMap((m) => (m.fim ? [pontos(m.fim.resultado, m.cor)] : []));
  const soma = fechadas.reduce<number>((a, b) => a + b, 0);
  const aberta = mesas.find((m) => !m.fim);
  return (
    <div className="pagina">
      <header>
        <h1>Simultânea</h1>
        <p>
          {!mesas.length
            ? 'Esta simultânea não está neste aparelho.'
            : fechadas.length
              ? `${String(soma).replace('.', ',')} de ${contar(fechadas.length, 'ponto', 'pontos')}, com ${contar(mesas.length - fechadas.length, 'mesa aberta', 'mesas abertas')}.`
              : `${mesas.length} mesas. Você joga de brancas em todas.`}
        </p>
      </header>
      {aberta && (
        <a className="b forte" href={`#/partida/${aberta.id}`}>
          Ir para a mesa {aberta.simultanea?.mesa}
        </a>
      )}
      <ul className="partidas">
        {mesas.map((m) => (
          <li key={m.id}>
            <a href={`#/partida/${m.id}`}>
              <Miniatura fen={partidaDe(m).fen} orientacao={m.cor} />
              <span>
                <b>
                  Mesa {m.simultanea?.mesa}, {nomeDoRival(m)}
                </b>
                <span className="suave">{m.fim ? textoDoFim(m.fim, m.cor) : 'Em andamento'}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
      <a className="b" href="#/jogar">
        Voltar para Jogar
      </a>
    </div>
  );
}
