import { personagensPara } from '@xadrez/content';
import { categoria, type Cor, fileiraSorteada, RATING_MAX, RATING_MIN } from '@xadrez/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { banco, forcaEm, type Modo, partidaDe, salvarPartida } from '../dados/banco.ts';
import { nomeDoRival } from '../dados/exportar.ts';
import { novoRegistro } from '../jogo/controle.ts';
import { irPara } from '../rotas.ts';
import { SERVIDOR } from '../pessoas/configuracao.ts';
import { Retrato } from '../tabuleiro/Retrato.tsx';
import { Miniatura } from '../tabuleiro/Tabuleiro.tsx';
import { lancesCheios, RITMO_PADRAO, RITMOS } from '../textos.ts';

type Lado = Cor | 'sorteio';
type Escolha = {
  nivel: number | 'auto';
  personagem: string;
  ritmo: string;
  lado: Lado;
  modo: Modo;
  pecas: 'normal' | 'sorteadas';
};

const MODOS: Record<Modo, string> = {
  professor: 'Avisa ameaças, dá dicas e sugere planos. Dá para voltar lances.',
  seria: 'Sem ajuda e sem voltar lances. Ajusta o próximo adversário.',
  livre: 'Sem ajuda, mas dá para voltar lances.',
};

const CHAVE = 'xadrez-ultima-escolha';
const PADRAO: Escolha = {
  nivel: 'auto',
  personagem: '',
  ritmo: '10+0',
  lado: 'sorteio',
  modo: 'professor',
  pecas: 'normal',
};

function lembrada(): Escolha {
  try {
    return { ...PADRAO, ...(JSON.parse(localStorage.getItem(CHAVE) ?? '{}') as object) };
  } catch {
    return PADRAO;
  }
}
const centena = (rating: number) =>
  Math.min(RATING_MAX, Math.max(RATING_MIN, Math.round(rating / 100) * 100));

const minuscula = (texto: string) => texto.charAt(0).toLowerCase() + texto.slice(1);

function corPara(lado: Lado): Cor {
  if (lado !== 'sorteio') return lado;
  return Math.random() < 0.5 ? 'white' : 'black';
}

function EmAberto() {
  const abertas = useLiveQuery(async () => {
    const todas = await banco.partidas.orderBy('atualizada').reverse().toArray();
    // De cada simultânea aparece só a primeira mesa aberta.
    const vistos = new Set<string>();
    return todas
      .filter((p) => {
        const grupo = p.simultanea?.grupo;
        if (p.fim || (grupo && vistos.has(grupo))) return false;
        if (grupo) vistos.add(grupo);
        return true;
      })
      .slice(0, 3);
  }, []);
  if (!abertas?.length) return null;
  return (
    <section aria-labelledby="em-aberto">
      <h2 id="em-aberto">Em andamento</h2>
      <ul className="partidas">
        {abertas.map((registro) => (
          <li key={registro.id}>
            <a
              href={
                registro.simultanea
                  ? `#/jogar/simultanea/${registro.simultanea.grupo}`
                  : `#/partida/${registro.id}`
              }
            >
              <Miniatura fen={partidaDe(registro).fen} orientacao={registro.cor} />
              <span>
                <b>{registro.simultanea ? 'Simultânea' : nomeDoRival(registro)}</b>
                <span className="suave">
                  {lancesCheios(registro.lances.length)}, {categoria(registro.ritmo)}
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Jogar({ rival }: { rival: string | null }) {
  const [escolha, setEscolha] = useState(() => ({
    ...lembrada(),
    ...(rival && { personagem: rival }),
  }));
  const [erro, setErro] = useState('');
  const mudar = (parte: Partial<Escolha>) => setEscolha((e) => ({ ...e, ...parte }));

  const ritmo = RITMOS.find((r) => r.id === escolha.ritmo) ?? RITMO_PADRAO;
  const tipo = categoria(ritmo.ritmo);
  const forca = useLiveQuery(() => forcaEm(tipo), [tipo]);
  const rating = escolha.nivel === 'auto' ? forca && centena(forca.rating) : escolha.nivel;
  const lista = rating ? personagensPara(rating) : [];
  const personagem = lista.find((p) => p.id === escolha.personagem) ?? lista[0];

  // No celular a lista é um carrossel: mostra quem está escolhido.
  const rivais = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const cartao = rivais.current?.querySelector<HTMLElement>('.rival:has(:checked)');
    if (cartao) rivais.current?.scrollTo({ left: cartao.offsetLeft - 16 });
  }, [rating]);

  const sorteadas = escolha.pecas === 'sorteadas';
  const mover = (passo: number) => rating && mudar({ nivel: centena(rating + passo) });

  const jogar = async () => {
    if (!rating || !personagem) return;
    const cor = corPara(escolha.lado);
    const registro = novoRegistro({
      personagem: personagem.id,
      rating,
      cor,
      ritmo: ritmo.ritmo,
      modo: sorteadas ? 'livre' : escolha.modo,
      ...(sorteadas && { inicial: fileiraSorteada() }),
    });
    try {
      localStorage.setItem(CHAVE, JSON.stringify({ ...escolha, personagem: personagem.id }));
      await salvarPartida(registro);
      irPara(`partida/${registro.id}`);
    } catch {
      setErro('Não consegui criar a partida. Confira se o navegador permite armazenamento.');
    }
  };

  return (
    <div className="pagina jogar">
      <h1>Jogar</h1>
      <EmAberto />
      {SERVIDOR && (
        <a className="porta" href="#/jogar/amigo">
          <span>
            <b>Jogar com alguém</b>
            <span>Mande um link. A outra pessoa não precisa de cadastro.</span>
          </span>
          <span className="b">Convidar</span>
        </a>
      )}
      <a className="porta" href="#/jogar/lichess">
        <span>
          <b>Contra pessoas, no Lichess</b>
          <span>Partidas de 10 minutos ou mais, com a sua conta de lá.</span>
        </span>
        <span className="b">Abrir</span>
      </a>
      <a className="porta" href="#/jogar/simultanea">
        <span>
          <b>Simultânea</b>
          <span>Você contra 3, 5 ou 8 ao mesmo tempo.</span>
        </span>
        <span className="b">Montar</span>
      </a>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void jogar();
        }}
      >
        <fieldset>
          <legend className="titulo">Adversário</legend>
          <div className="nivel">
            <button
              type="button"
              className="b"
              aria-label="100 pontos a menos"
              disabled={!rating || rating <= RATING_MIN}
              onClick={() => mover(-100)}
            >
              −
            </button>
            <output aria-live="polite">
              <b>{rating ?? '…'}</b>
              <span className="suave">rating estimado</span>
            </output>
            <button
              type="button"
              className="b"
              aria-label="100 pontos a mais"
              disabled={!rating || rating >= RATING_MAX}
              onClick={() => mover(100)}
            >
              +
            </button>
            <label className="opcao">
              <input
                type="checkbox"
                checked={escolha.nivel === 'auto'}
                onChange={(e) => mudar({ nivel: e.target.checked ? 'auto' : (rating ?? 800) })}
              />
              Automático
            </label>
          </div>
          <div className="rivais" ref={rivais}>
            {lista.map((p) => (
              <label key={p.id} className="rival">
                <input
                  type="radio"
                  name="personagem"
                  checked={p.id === personagem?.id}
                  onChange={() => mudar({ personagem: p.id })}
                />
                <Retrato de={p} />
                <span>
                  <b>{p.nome}</b>
                  {p.quem && <span>{p.quem}</span>}
                  <span className={p.quem && 'suave'}>{p.jeito}</span>
                  {p.pontoFraco && (
                    <span className="suave">Ponto fraco: {minuscula(p.pontoFraco)}</span>
                  )}
                </span>
              </label>
            ))}
          </div>
          {personagem?.retrato && (
            <p className="suave apoio">
              Joga as aberturas deste mestre, na força escolhida. Não é a pessoa da foto.{' '}
              <a href="#/creditos">Saiba mais e veja os créditos</a>
            </p>
          )}
        </fieldset>

        <div className="ajustes">
          <fieldset>
            <legend className="titulo">Tempo</legend>
            <div className="opcoes">
              {RITMOS.map((r) => (
                <label key={r.id} className="opcao">
                  <input
                    type="radio"
                    name="ritmo"
                    checked={r.id === ritmo.id}
                    onChange={() => mudar({ ritmo: r.id })}
                  />
                  {r.nome}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="titulo">Suas peças</legend>
            <div className="opcoes">
              {(
                [
                  ['white', 'Brancas'],
                  ['black', 'Pretas'],
                  ['sorteio', 'Sorteio'],
                ] as const
              ).map(([valor, nome]) => (
                <label key={valor} className="opcao">
                  <input
                    type="radio"
                    name="lado"
                    checked={escolha.lado === valor}
                    onChange={() => mudar({ lado: valor })}
                  />
                  {nome}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="titulo">Posição inicial</legend>
            <div className="opcoes">
              {(
                [
                  ['normal', 'Normal'],
                  ['sorteadas', 'Peças sorteadas (Chess960)'],
                ] as const
              ).map(([valor, nome]) => (
                <label key={valor} className="opcao">
                  <input
                    type="radio"
                    name="pecas"
                    checked={escolha.pecas === valor}
                    onChange={() => mudar({ pecas: valor })}
                  />
                  {nome}
                </label>
              ))}
            </div>
            {sorteadas && (
              <p className="suave apoio">
                É o Chess960: a fileira de trás muda a cada partida, igual para os dois. Para rocar,
                leve o rei até a sua torre: os dois terminam nas casas do roque comum. A partida é
                sempre livre, sem mudar a sua força.
              </p>
            )}
          </fieldset>
          <fieldset hidden={sorteadas}>
            <legend className="titulo">Modo</legend>
            <div className="opcoes">
              {(
                [
                  ['professor', 'Com professor'],
                  ['seria', 'Séria'],
                  ['livre', 'Livre'],
                ] as const
              ).map(([valor, nome]) => (
                <label key={valor} className="opcao">
                  <input
                    type="radio"
                    name="modo"
                    checked={escolha.modo === valor}
                    onChange={() => mudar({ modo: valor })}
                  />
                  {nome}
                </label>
              ))}
            </div>
            <p className="suave apoio">{MODOS[escolha.modo]}</p>
          </fieldset>
          {erro && (
            <p role="alert" className="erro">
              {erro}
            </p>
          )}
          <button type="submit" className="b forte grande" disabled={!personagem}>
            {personagem ? `Jogar contra ${personagem.nome}` : 'Escolha um adversário'}
          </button>
        </div>
      </form>
    </div>
  );
}
