import { type AberturaDeEstudo, aberturasDeEstudo } from '@xadrez/content';
import { type Cor, linhaEmPortugues, numerada, Partida } from '@xadrez/core';
import { decorado } from '@xadrez/srs';
import { useLiveQuery } from 'dexie-react-hooks';
import { type ReactNode, useState } from 'react';
import { banco, type LinhaPropria } from '../dados/banco.ts';
import { Miniatura } from '../tabuleiro/Tabuleiro.tsx';
import {
  apagarLinha,
  colocar,
  type LadoDoRepertorio,
  lerRepertorio,
  saemPor,
  tirar,
} from '../treino/repertorio.ts';
import { Progresso } from './Estudar.tsx';

const MOSTRAR = 4;
const nomeDe = (id: string) => aberturasDeEstudo().find((a) => a.id === id)?.nome ?? id;
const vezes = (n: number) => (n === 1 ? 'Em 1 partida' : `Em ${n} partidas`);
const vezesSuas = (n: number) => `${vezes(n)} ${n === 1 ? 'sua' : 'suas'}`;
const emPortugues = (fen: string, uci: string) =>
  linhaEmPortugues(Partida.nova(fen).posicao, [uci])[0] ?? uci;

export function Repertorio() {
  const lados = useLiveQuery(lerRepertorio, []);
  const estados = useLiveQuery(async () => {
    const cartoes = await banco.cartoes.where('tipo').equals('abertura').toArray();
    return new Map(cartoes.map((c) => [c.id, decorado(c.memoria) ? 'firme' : 'indo-bem']));
  }, []);
  if (!lados) return <p className="pagina">Abrindo</p>;
  const proxima = lados.flatMap((l) => l.faltam).sort((a, b) => b.vezes - a.vezes)[0];
  const vazio = lados.every((l) => !l.escolhidas.length && !l.proprias.length);
  return (
    <div className="pagina repertorio">
      <header>
        <h1>Meu repertório</h1>
        <p>
          {vazio
            ? 'Coloque aqui as aberturas que você joga. O app mostra o que ainda falta responder e compara com as suas partidas.'
            : 'O que você joga, o que falta responder e onde as suas partidas saíram do plano.'}
        </p>
      </header>
      {proxima && (
        <a className="porta" href={`#/estudar/linha/${proxima.l.id}`}>
          <span>
            <b>
              {proxima.a.nome}: {proxima.l.nome}
            </b>
            <span>
              {proxima.vezes
                ? `${vezesSuas(proxima.vezes)}, e ainda sem estudo.`
                : 'A próxima linha do seu repertório para aprender.'}
            </span>
          </span>
          <span className="b forte">Estudar</span>
        </a>
      )}
      {lados.map((lado) => (
        <Lado key={lado.cor} lado={lado} estados={estados} />
      ))}
    </div>
  );
}

function Lado({
  lado,
  estados,
}: {
  lado: LadoDoRepertorio;
  estados: Map<string, string> | undefined;
}) {
  const { cor, escolhidas, semResposta, saidas } = lado;
  const tem = escolhidas.length > 0;
  const temAlgo = tem || lado.proprias.length > 0;
  // O que já apareceu nas partidas fica só lá, com a contagem.
  const vistos = new Set(semResposta.slice(0, MOSTRAR).map((o) => o.lances.join()));
  const faltam = lado.lacunas.filter((l) => !vistos.has(l.lances.join()));
  const outras = aberturasDeEstudo().filter((a) => a.cor === cor && !escolhidas.includes(a));
  const quadro = cor === 'white' ? 'com as brancas' : 'com as pretas';
  return (
    <>
      <section aria-labelledby={`rep-${cor}`}>
        <h2 id={`rep-${cor}`}>{cor === 'white' ? 'Com as brancas' : 'Com as pretas'}</h2>
        {tem ? (
          <ul className="lista com-botao">
            {escolhidas.map((a) => (
              <Linha key={a.id} abertura={a} frase={a.contra}>
                <Progresso abertura={a} estados={estados} />
              </Linha>
            ))}
          </ul>
        ) : (
          <p>Nada escolhido ainda.</p>
        )}
        {temAlgo && (
          <a className="b" href={`#/estudar/praticar/${cor}`}>
            Praticar contra as respostas mais jogadas
          </a>
        )}
        <details open={!tem}>
          <summary>{tem ? 'Colocar ou trocar' : 'Escolher'}</summary>
          <ul className="lista com-botao">
            {outras.map((a) => {
              const saem = saemPor(a, escolhidas);
              return (
                <Linha
                  key={a.id}
                  abertura={a}
                  fora
                  trocar={saem.length > 0}
                  frase={
                    saem.length
                      ? `${a.contra}. Entra no lugar de ${saem.map((s) => s.nome).join(' e ')}.`
                      : a.contra
                  }
                />
              );
            })}
          </ul>
        </details>
      </section>
      <section aria-labelledby={`minhas-${cor}`}>
        <h3 id={`minhas-${cor}`}>Minhas linhas {quadro}</h3>
        {lado.proprias.length > 0 && (
          <ul className="lista com-botao">
            {lado.proprias.map((l) => (
              <Propria key={l.id} linha={l} estado={estados?.get(`abertura-${l.id}`)} />
            ))}
          </ul>
        )}
        <a className="b" href={`#/estudar/montar/${cor}`}>
          Montar uma linha
        </a>
      </section>
      {tem && faltam.length > 0 && (
        <section aria-labelledby={`falta-${cor}`}>
          <h3 id={`falta-${cor}`}>Falta resposta {quadro}</h3>
          <ul className="lista com-botao">
            {faltam.map((l) => (
              <Buraco key={l.lances.join()} cor={cor} {...l} />
            ))}
          </ul>
        </section>
      )}
      {temAlgo && lado.partidas > 0 && (
        <section aria-labelledby={`jogou-${cor}`}>
          <h3 id={`jogou-${cor}`}>Nas suas partidas {quadro}</h3>
          {!semResposta.length && !saidas.length && (
            <p>Nenhuma saída do repertório até aqui, em {lado.partidas} lidas.</p>
          )}
          <ul className="lista com-botao">
            {semResposta.slice(0, MOSTRAR).map((o) => (
              <Buraco
                key={o.fen + o.lances.at(-1)}
                cor={cor}
                lances={o.lances}
                aberturas={o.aberturas}
                partida={{ id: o.partidaId, vezes: o.vezes }}
              />
            ))}
            {saidas.slice(0, MOSTRAR).map((o) => (
              <li key={o.fen + o.lances.at(-1)}>
                <a href={`#/revisao/${o.partidaId}/${o.lances.length}`}>
                  <Miniatura fen={o.fen} orientacao={cor} />
                  <span>
                    <b>
                      O repertório pede {o.esperados.map((u) => emPortugues(o.fen, u)).join(' ou ')}
                    </b>
                    <span className="suave">
                      {vezes(o.vezes)} você jogou {emPortugues(o.fen, o.lances.at(-1) ?? '')}.
                    </span>
                    <span className="progresso">Ver a partida</span>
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

function Linha(props: {
  abertura: AberturaDeEstudo;
  frase: string;
  fora?: boolean;
  trocar?: boolean;
  children?: ReactNode;
}) {
  const { abertura: a, fora = false } = props;
  const acao = fora ? (props.trocar ? 'Trocar' : 'Colocar') : 'Tirar';
  return (
    <li>
      <a href={`#/licao/abertura/${a.id}`}>
        <Miniatura fen={Partida.deLances(a.linhas[0]?.lances ?? []).fen} orientacao={a.cor} />
        <span>
          <b>{a.nome}</b>
          <span className="suave">{props.frase}</span>
          {props.children}
        </span>
      </a>
      <button
        type="button"
        className="b"
        aria-label={`${acao} ${a.nome}`}
        onClick={() => void (fora ? colocar(a.id) : tirar(a.id))}
      >
        {acao}
      </button>
    </li>
  );
}

function Propria({ linha, estado }: { linha: LinhaPropria; estado: string | undefined }) {
  const [perguntou, setPerguntou] = useState(false);
  return (
    <li>
      <a href={`#/estudar/linha/${linha.id}`}>
        <Miniatura fen={Partida.deLances(linha.lances).fen} orientacao={linha.cor} />
        <span>
          <b>{linha.nome}</b>
          <span className="suave">{numerada(linha.lances)}</span>
          <span className="progresso">
            {estado === 'firme' ? 'Decorada ✓' : estado ? 'Em revisão' : 'Ainda sem estudo'}
          </span>
        </span>
      </a>
      <button
        type="button"
        className="b"
        aria-label={`${perguntou ? 'Confirmar: apagar' : 'Apagar'} ${linha.nome}`}
        onClick={() => (perguntou ? void apagarLinha(linha.id) : setPerguntou(true))}
      >
        {perguntou ? 'Confirmar' : 'Apagar'}
      </button>
    </li>
  );
}

/** Um lance do rival sem resposta no repertório. */
function Buraco(props: {
  cor: Cor;
  lances: string[];
  aberturas: string[];
  partida?: { id: string; vezes: number };
}) {
  const { cor, lances, aberturas, partida } = props;
  const [primeira] = aberturas;
  const texto = numerada(lances);
  return (
    <li>
      <a
        href={
          primeira ? `#/licao/abertura/${primeira}` : `#/estudar/montar/${cor}/${lances.join('-')}`
        }
      >
        <Miniatura fen={Partida.deLances(lances).fen} orientacao={cor} />
        <span>
          <b>{texto}</b>
          <span className="suave">
            {partida && `${vezesSuas(partida.vezes)}. `}
            {primeira
              ? `Quem responde: ${aberturas.map(nomeDe).join(' ou ')}.`
              : 'O app não tem linha para isto. Toque para montar a sua resposta.'}
          </span>
        </span>
      </a>
      {primeira && aberturas.length === 1 && (
        <button
          type="button"
          className="b"
          aria-label={`Colocar ${nomeDe(primeira)}`}
          onClick={() => void colocar(primeira)}
        >
          Colocar
        </button>
      )}
    </li>
  );
}
