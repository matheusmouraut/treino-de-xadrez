import {
  aberturasDeEstudo,
  type AberturaDeEstudo,
  EXEMPLOS_DE_PLANO,
  type FinalDeEstudo,
  FINAIS,
  GRUPOS_DE_TEORIA,
  PARTIDAS,
  type LinhaDeEstudo,
  TEORIA,
} from '@xadrez/content';
import { type Cor, type Exercicio, FEN_INICIAL, Partida, PLANOS } from '@xadrez/core';
import { decorado } from '@xadrez/srs';
import { Azulejo, type TipoDeAzulejo } from '@xadrez/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { type ReactNode, useCallback, useMemo, useState } from 'react';
import { banco } from '../dados/banco.ts';
import { idDoMomento, notasDaLinha } from '../licao/montar.ts';
import { irPara } from '../rotas.ts';
import { Miniatura } from '../tabuleiro/Tabuleiro.tsx';
import { comoAbertura } from '../treino/repertorio.ts';
import { concluir, guardarCartao, type Resultado } from '../treino/dados.ts';
import { Resolver } from '../treino/Resolver.tsx';

const GRUPOS_DE_PLANO = [
  {
    id: 'planos-gerais',
    nome: 'Planos para qualquer partida',
    frase: 'Dependem das peças e do material, não da abertura.',
    serve: (peso: number) => peso < 3,
  },
  {
    id: 'planos-de-estrutura',
    nome: 'Planos pela estrutura de peões',
    frase: 'Os peões mudam pouco. Reconheça o desenho e você já sabe o que procurar.',
    serve: (peso: number) => peso === 3,
  },
];

export type Aba = 'teoria' | 'aberturas' | 'meio-jogo' | 'finais';
const ABAS: Record<Aba, { nome: string; azulejo: TipoDeAzulejo; frase: string }> = {
  teoria: {
    nome: 'Teoria',
    azulejo: 'torre',
    frase: 'O que os lances têm em comum. Cada aula termina com uma pergunta no tabuleiro.',
  },
  aberturas: {
    nome: 'Aberturas',
    azulejo: 'peao',
    frase: 'Veja o motivo de cada lance e depois repita de memória.',
  },
  'meio-jogo': {
    nome: 'Meio-jogo',
    azulejo: 'bispo',
    frase: 'Partidas de mestres e o que fazer quando não há golpe à vista.',
  },
  finais: {
    nome: 'Finais',
    azulejo: 'rei',
    frase: 'Veja como se faz e depois jogue contra o Stockfish.',
  },
};
const GRUPOS: FinalDeEstudo['grupo'][] = [
  'Mates básicos',
  'Rei e peão',
  'Torre e peão',
  'Outros finais',
];

export function Estudar({ aba }: { aba: Aba }) {
  const { azulejo, frase } = ABAS[aba];
  return (
    <div className="com-faixa">
      <div className="faixa baixa" aria-hidden="true">
        <Azulejo tipo={azulejo} colunas={18} linhas={2} />
      </div>
      <div className="pagina estudar">
        <header>
          <h1>Estudar</h1>
          <p>{frase}</p>
          <div className="atalhos">
            <a className="b" href="#/biblioteca">
              Biblioteca
            </a>
            <a className="b" href="#/mestres">
              Mestres
            </a>
            <a className="b" href="#/analise">
              Tabuleiro de análise e explorador
            </a>
          </div>
        </header>
        <nav className="abas" aria-label="Assuntos">
          {(Object.keys(ABAS) as Aba[]).map((a) => (
            <a key={a} href={`#/estudar/${a}`} aria-current={a === aba ? 'page' : undefined}>
              {ABAS[a].nome}
            </a>
          ))}
        </nav>
        {aba === 'teoria' ? (
          <Teoria />
        ) : aba === 'aberturas' ? (
          <Aberturas />
        ) : aba === 'finais' ? (
          <Finais />
        ) : (
          <MeioJogo />
        )}
      </div>
    </div>
  );
}

/** Uma linha da lista: tabuleiro pequeno, nome e uma frase. */
function Item(props: {
  href: string;
  fen: string;
  cor: Cor;
  nome: string;
  frase: string;
  children?: ReactNode;
}) {
  return (
    <li>
      <a href={props.href}>
        <Miniatura fen={props.fen} orientacao={props.cor} />
        <span>
          <b>{props.nome}</b>
          <span className="suave">{props.frase}</span>
          {props.children}
        </span>
      </a>
    </li>
  );
}

function Teoria() {
  const feitas = useLiveQuery(async () => {
    const eventos = await banco.eventos.where('tipo').equals('aula-feita').toArray();
    return new Set(eventos.flatMap((e) => (e.tipo === 'aula-feita' ? [e.aula] : [])));
  }, []);
  return GRUPOS_DE_TEORIA.map((grupo, i) => (
    <section key={grupo} aria-labelledby={`teoria-${i}`}>
      <h2 id={`teoria-${i}`}>{grupo}</h2>
      <ul className="lista">
        {TEORIA.filter((a) => a.grupo === grupo).map((a) => (
          <Item
            key={a.id}
            href={`#/licao/teoria/${a.id}`}
            fen={a.passos[0]?.fen ?? FEN_INICIAL}
            cor={a.cor}
            nome={a.nome}
            frase={a.resumo}
          >
            {feitas?.has(a.id) && <span className="progresso">Aula feita ✓</span>}
          </Item>
        ))}
      </ul>
    </section>
  ));
}

function Aberturas() {
  const estados = useLiveQuery(async () => {
    const cartoes = await banco.cartoes.where('tipo').equals('abertura').toArray();
    return new Map(cartoes.map((c) => [c.id, decorado(c.memoria) ? 'firme' : 'indo-bem']));
  }, []);
  const lados = (['white', 'black'] as const).map((cor) => (
    <section key={cor} aria-labelledby={`ab-${cor}`}>
      <h2 id={`ab-${cor}`}>{cor === 'white' ? 'Com as brancas' : 'Com as pretas'}</h2>
      <ul className="lista">
        {aberturasDeEstudo()
          .filter((a) => a.cor === cor)
          .map((a) => (
            <Item
              key={a.id}
              href={`#/licao/abertura/${a.id}`}
              fen={Partida.deLances(a.linhas[0]?.lances ?? []).fen}
              cor={a.cor}
              nome={a.nome}
              frase={`${a.contra}. ${a.ideia}`}
            >
              <Progresso abertura={a} estados={estados} />
            </Item>
          ))}
      </ul>
    </section>
  ));
  return (
    <>
      <a className="porta" href="#/estudar/repertorio">
        <span>
          <b>Meu repertório</b>
          <span>Escolha o que você joga e veja onde falta resposta.</span>
        </span>
        <span className="b forte">Abrir</span>
      </a>
      {lados}
    </>
  );
}

export function Progresso(props: {
  abertura: AberturaDeEstudo;
  estados: Map<string, string> | undefined;
}) {
  const { linhas } = props.abertura;
  const sabidas = linhas.filter((l) => props.estados?.has(idDaLinha(l))).length;
  return (
    <span className="progresso">
      <span className="fita" aria-hidden="true">
        {linhas.map((l) => (
          <i key={l.id} data-estado={props.estados?.get(idDaLinha(l)) ?? 'nao-sei'} />
        ))}
      </span>
      {sabidas > 0 && `${sabidas} de `}
      {linhas.length} {linhas.length === 1 ? 'linha' : 'linhas'}
    </span>
  );
}

function MeioJogo() {
  const itens = useMemo(
    () =>
      PLANOS.flatMap((plano) => {
        const e = EXEMPLOS_DE_PLANO[plano.id];
        if (!e) return [];
        const fen = e.inicio.startsWith('FEN ')
          ? e.inicio.slice(4)
          : e.inicio.split(' ').reduce((p, san) => p.jogarSan(san), Partida.nova()).fen;
        return [{ plano, fen, cor: e.cor }];
      }),
    [],
  );
  const achados = useLiveQuery(async () => {
    const eventos = await banco.eventos.where('tipo').equals('aula-feita').toArray();
    return new Set(eventos.flatMap((e) => (e.tipo === 'aula-feita' ? [e.aula] : [])));
  }, []);
  const partidas = useMemo(
    () =>
      PARTIDAS.map((p) => ({
        ...p,
        fen: p.lances
          .split(' ')
          .slice(0, p.momentos[0]?.em)
          .reduce((q, san) => q.jogarSan(san), Partida.nova()).fen,
      })),
    [],
  );
  return (
    <>
      <section aria-labelledby="partidas">
        <h2 id="partidas">Partidas comentadas</h2>
        <p>Siga cada lance e, nos momentos que decidiram, procure o lance antes de ver.</p>
        <ul className="lista">
          {partidas.map((p) => {
            const vistos = p.momentos.filter((_, n) => achados?.has(idDoMomento(p.id, n))).length;
            return (
              <Item
                key={p.id}
                href={`#/licao/partida/${p.id}`}
                fen={p.fen}
                cor={p.cor}
                nome={p.nome}
                frase={`${p.brancas} contra ${p.pretas}, ${p.quando}.`}
              >
                <span className="progresso">
                  {vistos === p.momentos.length
                    ? 'Vista até o fim ✓'
                    : `${vistos} de ${p.momentos.length} ${p.momentos.length === 1 ? 'momento' : 'momentos'}`}
                </span>
              </Item>
            );
          })}
        </ul>
      </section>
      {GRUPOS_DE_PLANO.map(({ id, nome, frase, serve }) => (
        <section key={id} aria-labelledby={id}>
          <h2 id={id}>{nome}</h2>
          <p>{frase}</p>
          <ul className="lista">
            {itens
              .filter(({ plano }) => serve(plano.peso))
              .map(({ plano, fen, cor }) => (
                <Item
                  key={plano.id}
                  href={`#/licao/plano/${plano.id}`}
                  fen={fen}
                  cor={cor}
                  nome={plano.nome}
                  frase={plano.ideia}
                />
              ))}
          </ul>
        </section>
      ))}
    </>
  );
}

function Finais() {
  const dados = useLiveQuery(async () => {
    const [eventos, cartoes] = await Promise.all([
      banco.eventos.where('tipo').equals('exercicio-feito').toArray(),
      banco.cartoes.where('tipo').equals('final').toArray(),
    ]);
    const agora = Date.now();
    const vencem = new Set(cartoes.filter((c) => c.memoria.vence <= agora).map((c) => c.id));
    const feitos = new Set(
      eventos.flatMap((e) =>
        e.tipo === 'exercicio-feito' && e.modo === 'final' && e.acertou ? [e.exercicio] : [],
      ),
    );
    return { vencem, feitos };
  }, []);
  const prontos = FINAIS.filter((f) => dados?.feitos.has(`final-${f.id}`)).length;
  const lista = GRUPOS.map((grupo, i) => (
    <section key={grupo} aria-labelledby={`grupo-${i}`}>
      <h2 id={`grupo-${i}`}>{grupo}</h2>
      <ul className="lista">
        {FINAIS.filter((f) => f.grupo === grupo).map((f) => (
          <Item
            key={f.id}
            href={
              dados?.vencem.has(`final-${f.id}`)
                ? `#/estudar/final/${f.id}`
                : `#/licao/final/${f.id}`
            }
            fen={f.fen}
            cor={f.cor}
            nome={f.nome}
            frase={f.ideia[0] ?? ''}
          >
            <span className="progresso">
              {dados?.vencem.has(`final-${f.id}`)
                ? 'Hora de refazer'
                : dados?.feitos.has(`final-${f.id}`)
                  ? 'Feito sem escorregar ✓'
                  : f.meta === 'vencer'
                    ? 'Meta: ganhar'
                    : 'Meta: empatar'}
            </span>
          </Item>
        ))}
      </ul>
    </section>
  ));
  return (
    <>
      <p>
        {prontos} de {FINAIS.length} feitos sem escorregar. Cada final que você joga até o fim volta
        para refazer, no tempo certo.
      </p>
      {lista}
    </>
  );
}

export const idDaLinha = (l: LinhaDeEstudo) => `abertura-${l.id}`;
const comoExercicio = (a: AberturaDeEstudo, l: LinhaDeEstudo): Exercicio => ({
  id: idDaLinha(l),
  fen: FEN_INICIAL,
  lances: l.lances,
  cor: a.cor,
  temas: [],
  rating: null,
  titulo: `${a.nome}: ${l.nome}`,
  ...(l.plano && { explicacao: l.plano }),
});

type Achada = { abertura: AberturaDeEstudo; linha: LinhaDeEstudo };

function doApp(id: string): Achada | null {
  for (const abertura of aberturasDeEstudo()) {
    const linha = abertura.linhas.find((x) => x.id === id);
    if (linha) return { abertura, linha };
  }
  return null;
}
async function daPessoa(id: string): Promise<Achada | null> {
  const propria = await banco.linhas.get(id);
  if (!propria) return null;
  const abertura = comoAbertura(propria.cor, [propria]);
  const [linha] = abertura.linhas;
  return linha ? { abertura, linha } : null;
}

export function EstudarLinha({ id }: { id: string }) {
  const achada = useLiveQuery(async () => doApp(id) ?? (await daPessoa(id)), [id]);
  if (achada === undefined) return <p className="pagina">Abrindo</p>;
  if (!achada) {
    return (
      <div className="pagina">
        <h1>Linha não encontrada</h1>
        <a className="b" href="#/estudar/aberturas">
          Voltar para Estudar
        </a>
      </div>
    );
  }
  return <Decorar {...achada} />;
}

/** Primeiro com a seta e o motivo de cada lance, depois de memória. Aí entra na revisão. */
function Decorar({ abertura, linha }: Achada) {
  // Fica com a primeira leitura: gravar no banco não recomeça a linha.
  const [{ exercicio, notas }] = useState(() => ({
    exercicio: comoExercicio(abertura, linha),
    notas: notasDaLinha(linha.lances),
  }));
  const volta = linha.id.startsWith('minha-') ? 'estudar/repertorio' : 'estudar/aberturas';
  const [guiado, setGuiado] = useState(true);
  const [vez, setVez] = useState(0);
  const aoTerminar = useCallback(
    (r: Resultado) => {
      if (guiado) return;
      void guardarCartao('abertura', exercicio).then(() => concluir(exercicio, r, 'abertura'));
    },
    [guiado, exercicio],
  );
  return (
    <Resolver
      key={vez}
      exercicio={exercicio}
      titulo={`${abertura.nome}, ${linha.nome}`}
      pergunta={guiado ? 'Siga a seta' : 'Agora de memória'}
      guiado={guiado}
      notas={notas}
      cabecalho={
        <p className="suave">
          {abertura.nome}: {linha.nome}
        </p>
      }
      seguir={guiado ? 'Fazer de memória' : 'Voltar para Estudar'}
      aoTerminar={aoTerminar}
      aoSeguir={() => {
        if (!guiado) return irPara(volta);
        setGuiado(false);
        setVez(vez + 1);
      }}
      aoSair={() => irPara(volta)}
    />
  );
}
