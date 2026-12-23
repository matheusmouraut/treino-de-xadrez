import {
  compararMedidas,
  diasAteConferir,
  HABILIDADES,
  MAXIMO_DE_PERGUNTAS,
  type Medida,
  SONDADAS,
  type SondagemGravada,
  sondagensDe,
} from '@xadrez/core';
import { PeaoProfessor } from '@xadrez/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { banco } from '../dados/banco.ts';
import { contar, dataCurta } from '../textos.ts';
import { concluir, type Resultado } from '../treino/dados.ts';
import { Resolver } from '../treino/Resolver.tsx';
import { type Pergunta, respondidas, seguirSondagem } from '../treino/sondagem.ts';

/** Diferença para o nível geral que vale comentar, ainda como pista. */
const PISTA = 100;

/** Posições escolhidas para reduzir a maior dúvida. A mesma tela serve para a conferência mensal. */
export function Descoberta() {
  const [pergunta, setPergunta] = useState<Pergunta | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [abrindo, setAbrindo] = useState(false);
  const dados = useLiveQuery(async () => {
    const eventos = await banco.eventos.toArray();
    return {
      medidas: sondagensDe(eventos),
      feitas: respondidas(eventos),
      faltam: diasAteConferir(eventos, Date.now()),
    };
  }, []);
  if (!dados) return <p className="pagina">Abrindo</p>;

  const seguir = async () => {
    setFalhou(false);
    setAbrindo(true);
    try {
      setPergunta(await seguirSondagem());
    } catch {
      setPergunta(null);
      setFalhou(true);
    } finally {
      setAbrindo(false);
    }
  };

  if (pergunta) {
    const { exercicio, habilidade, numero } = pergunta;
    return (
      <Resolver
        key={exercicio.id}
        exercicio={exercicio}
        titulo={`Posição ${numero}, no máximo ${MAXIMO_DE_PERGUNTAS}`}
        pergunta={
          exercicio.cor === 'white'
            ? 'Ache o melhor lance das brancas'
            : 'Ache o melhor lance das pretas'
        }
        seguir="Próxima"
        aoTerminar={(r: Resultado) => void concluir(exercicio, r, 'sondagem', habilidade)}
        aoSeguir={() => void seguir()}
        aoSair={() => setPergunta(null)}
      />
    );
  }

  const { medidas, feitas, faltam } = dados;
  const ultima = medidas.at(-1);
  const pode = !ultima || faltam === 0 || feitas > 0;
  return (
    <div className="pagina descoberta">
      <header>
        <h1>{ultima ? 'Conferência mensal' : 'Descubra seu ponto de partida'}</h1>
        <p>
          {ultima
            ? 'Posições novas, uma vez por mês, para saber se o avanço é real ou só memória.'
            : `De 10 a ${MAXIMO_DE_PERGUNTAS} posições, cerca de 10 minutos. Cada uma é escolhida pelo que ainda não sei sobre você.`}
        </p>
      </header>
      {falhou && <p role="alert">Não consegui carregar a próxima posição. Confira a internet.</p>}
      {pode ? (
        <div className="fila">
          <PeaoProfessor humor="pensando" />
          <p className="texto">
            {feitas
              ? `Você já respondeu ${contar(feitas, 'posição', 'posições')}. Continua de onde parou.`
              : 'Não é prova. Errar me ajuda tanto quanto acertar. Se pedir dica, conto como dúvida.'}
          </p>
          <button
            type="button"
            className="b forte"
            disabled={abrindo}
            onClick={() => void seguir()}
          >
            {feitas ? 'Continuar' : 'Começar'}
          </button>
        </div>
      ) : (
        <p>
          A próxima abre em {contar(faltam ?? 0, 'dia', 'dias')}. Antes disso, a diferença seria só
          sorte.
        </p>
      )}
      {ultima && <Resultados ultima={ultima} anterior={medidas.at(-2)} />}
    </div>
  );
}

const redondo = (n: number) => Math.round(n / 50) * 50;
/** Os exercícios começam em 400: abaixo disso não há como medir. */
export function faixaDe({ nivel, desvio }: Medida): string {
  const de = redondo(nivel - 1.28 * desvio);
  const ate = Math.max(500, redondo(nivel + 1.28 * desvio));
  return de < 400 ? `até ${ate}` : `entre ${de} e ${ate}`;
}

export function mudouPara(antes: Medida, depois: Medida): string {
  const mudou = compararMedidas(antes, depois);
  return mudou === 'igual'
    ? 'A diferença cabe na margem: ainda não dá para dizer que mudou.'
    : mudou === 'subiu'
      ? 'Subiu além da margem de erro. O avanço é real.'
      : 'Ficou abaixo da vez anterior, além da margem. Vale revisar o que você já sabia.';
}

function Resultados(props: { ultima: SondagemGravada; anterior: SondagemGravada | undefined }) {
  const { ultima, anterior } = props;
  const lista = SONDADAS.map((h) => ({
    h,
    diferenca: ultima.niveis[h].nivel - ultima.nivel,
  })).sort((a, b) => a.diferenca - b.diferenca);
  const grupos = [
    { nome: 'Olhar primeiro', itens: lista.filter((x) => x.diferenca <= -PISTA) },
    { nome: 'Perto do seu nível', itens: lista.filter((x) => Math.abs(x.diferenca) < PISTA) },
    { nome: 'Pontos fortes', itens: lista.filter((x) => x.diferenca >= PISTA).reverse() },
  ].filter((g) => g.itens.length > 0);
  return (
    <section aria-labelledby="resultado">
      <h2 id="resultado">Resultado de {dataCurta(ultima.quando)}</h2>
      <p className="grande">{faixaDe(ultima)}</p>
      <p className="texto">
        É o seu nível em posições, na escala dos exercícios do Lichess. Não é rating de partida.
        {anterior && ` ${mudouPara(anterior, ultima)}`}
      </p>
      {grupos.map(({ nome, itens }) => (
        <div key={nome}>
          <h3>{nome}</h3>
          <p>{itens.map(({ h }) => HABILIDADES[h].nome).join(', ')}.</p>
        </div>
      ))}
      <p className="suave texto">
        São pistas: uma ou duas posições por habilidade não provam nada, e por isso o mapa não muda.
        Segurança, aberturas e uso do tempo só aparecem nas suas partidas.
      </p>
      <a className="b forte" href="#/tema">
        Ver o tema da semana
      </a>
    </section>
  );
}
