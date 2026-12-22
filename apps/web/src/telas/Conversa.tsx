import type { Experiencia, Incomodo, Objetivo, Respostas } from '@xadrez/core';
import { Azulejo, PeaoProfessor } from '@xadrez/ui';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { responder } from '../dados/banco.ts';
import { irPara } from '../rotas.ts';
import { EXPERIENCIAS, INCOMODOS, OBJETIVOS } from '../textos.ts';

const entradas = <K extends string>(mapa: Record<K, string>) =>
  Object.entries(mapa) as [K, string][];

function Escolhas<K extends string | number>(props: {
  nome: string;
  opcoes: [K, string][];
  marcadas: readonly K[];
  varias?: boolean;
  aoMarcar: (valor: K) => void;
}) {
  return (
    <div className="opcoes coluna">
      {props.opcoes.map(([valor, texto]) => (
        <label key={valor} className="opcao">
          <input
            type={props.varias ? 'checkbox' : 'radio'}
            name={props.nome}
            checked={props.marcadas.includes(valor)}
            onChange={() => props.aoMarcar(valor)}
          />
          {texto}
        </label>
      ))}
    </div>
  );
}

/** Perguntas iniciais. Todas podem ser puladas, e as respostas podem mudar depois no Perfil. */
export function Conversa({ anteriores }: { anteriores: Respostas | null }) {
  const [respostas, setRespostas] = useState<Respostas>(anteriores ?? {});
  const [passo, setPasso] = useState(0);
  const [erro, setErro] = useState('');
  const titulo = useRef<HTMLHeadingElement>(null);
  const primeira = useRef(true);

  useEffect(() => {
    if (primeira.current) primeira.current = false;
    else titulo.current?.focus();
  }, [passo]);

  const mudar = (parte: Partial<Respostas>) => setRespostas((r) => ({ ...r, ...parte }));
  const fora = respostas.ratingDeFora;
  const incomodos = respostas.incomodos ?? [];

  const passos: { pergunta: string; apoio?: string; campo: ReactNode }[] = [
    {
      pergunta: 'O que você quer com o xadrez?',
      campo: (
        <Escolhas<Objetivo>
          nome="objetivo"
          opcoes={entradas(OBJETIVOS)}
          marcadas={respostas.objetivo ? [respostas.objetivo] : []}
          aoMarcar={(objetivo) => mudar({ objetivo })}
        />
      ),
    },
    {
      pergunta: 'Como você joga hoje?',
      campo: (
        <Escolhas<Experiencia>
          nome="experiencia"
          opcoes={entradas(EXPERIENCIAS)}
          marcadas={respostas.experiencia ? [respostas.experiencia] : []}
          aoMarcar={(experiencia) => mudar({ experiencia })}
        />
      ),
    },
    {
      pergunta: 'O que mais incomoda nas suas partidas?',
      apoio: 'Marque quantas quiser.',
      campo: (
        <Escolhas<Incomodo>
          nome="incomodos"
          varias
          opcoes={entradas(INCOMODOS)}
          marcadas={incomodos}
          aoMarcar={(qual) =>
            mudar({
              incomodos: incomodos.includes(qual)
                ? incomodos.filter((i) => i !== qual)
                : [...incomodos, qual],
            })
          }
        />
      ),
    },
    {
      pergunta: 'Quanto tempo por dia?',
      campo: (
        <Escolhas<15 | 30 | 60>
          nome="minutos"
          opcoes={[
            [15, '15 minutos'],
            [30, '30 minutos'],
            [60, '1 hora'],
          ]}
          marcadas={respostas.minutosPorDia ? [respostas.minutosPorDia] : []}
          aoMarcar={(minutosPorDia) => mudar({ minutosPorDia })}
        />
      ),
    },
    {
      pergunta: 'Você tem rating em outro lugar?',
      apoio: 'Uso só para escolher o primeiro adversário. O número não diz o que você sabe.',
      campo: (
        <div className="linha-de-campos">
          <label>
            Onde
            <select
              className="campo"
              value={fora?.onde ?? ''}
              onChange={(e) => {
                const onde = e.target.value as NonNullable<typeof fora>['onde'] | '';
                setErro('');
                setRespostas(({ ratingDeFora, ...resto }) =>
                  onde
                    ? { ...resto, ratingDeFora: { onde, valor: ratingDeFora?.valor ?? 1000 } }
                    : resto,
                );
              }}
            >
              <option value="">Não tenho</option>
              <option value="chess.com">Chess.com</option>
              <option value="lichess">Lichess</option>
              <option value="fide">FIDE</option>
            </select>
          </label>
          {fora && (
            <label>
              Rating
              <input
                className="campo"
                type="number"
                inputMode="numeric"
                min={100}
                max={3300}
                value={fora.valor || ''}
                onChange={(e) =>
                  mudar({ ratingDeFora: { ...fora, valor: Number(e.target.value) } })
                }
              />
            </label>
          )}
        </div>
      ),
    },
  ];

  const atual = passos[passo] as (typeof passos)[number];
  const ultimo = passo === passos.length - 1;

  const concluir = async (finais: Respostas) => {
    try {
      await responder(finais);
      irPara(anteriores ? 'perfil' : 'jogar');
    } catch {
      setErro('Não consegui guardar neste aparelho. Confira se o navegador permite armazenamento.');
    }
  };
  const avancar = () => {
    if (!ultimo) return setPasso(passo + 1);
    if (fora && (fora.valor < 100 || fora.valor > 3300)) {
      return setErro('O rating precisa ficar entre 100 e 3300.');
    }
    void concluir(respostas);
  };

  return (
    <div className="conversa">
      <div className="mural">
        <Azulejo tipo="rei" colunas={12} linhas={14} />
        <PeaoProfessor humor={passo === 0 ? 'normal' : 'pensando'} />
      </div>
      <form
        className="pergunta"
        onSubmit={(e) => {
          e.preventDefault();
          avancar();
        }}
      >
        <p className="suave">
          Pergunta {passo + 1} de {passos.length}
        </p>
        <fieldset>
          <legend>
            <h1 ref={titulo} tabIndex={-1}>
              {atual.pergunta}
            </h1>
          </legend>
          {atual.apoio && <p className="apoio">{atual.apoio}</p>}
          {atual.campo}
        </fieldset>
        {erro && (
          <p role="alert" className="erro">
            {erro}
          </p>
        )}
        <div className="acoes">
          {passo > 0 && (
            <button type="button" className="b" onClick={() => setPasso(passo - 1)}>
              Voltar
            </button>
          )}
          <button type="submit" className="b forte">
            {ultimo ? 'Concluir' : 'Continuar'}
          </button>
        </div>
        <button type="button" className="ligacao" onClick={() => void concluir(respostas)}>
          {anteriores ? 'Guardar e sair' : 'Pular e jogar'}
        </button>
      </form>
    </div>
  );
}
