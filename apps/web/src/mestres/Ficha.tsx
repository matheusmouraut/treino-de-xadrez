import {
  abrirEstilos,
  marcasDe,
  MESTRES,
  type Marca,
  NAO_SE_DISTINGUEM,
  TEXTO_DO_TRACO,
} from '@xadrez/content';
import type { Perfil, Traco } from '@xadrez/core';
import { useCallback } from 'react';
import { Retrato } from '../tabuleiro/Retrato.tsx';
import { contar } from '../textos.ts';
import { escreverMedida, PARA_ADIVINHAR, useCarregado } from './dados.ts';

/** Aula que trata do que o traço mostra. */
const AULAS: Partial<Record<Traco, { mais: string; menos?: string }>> = {
  trocas: { mais: 'teoria/quando-trocar', menos: 'teoria/quando-trocar' },
  damas: { mais: 'plano/simplificar', menos: 'plano/complicar' },
  entrega: { mais: 'teoria/gambito' },
  opostos: { mais: 'teoria/ataque-ao-rei', menos: 'teoria/rei-seguro' },
  tempestade: { mais: 'teoria/ataque-ao-rei' },
  xeques: { mais: 'teoria/ataque-ao-rei' },
  frente: { mais: 'teoria/posto-avancado', menos: 'teoria/casas-fracas' },
  bispos: { mais: 'teoria/bispo-ou-cavalo', menos: 'teoria/bispo-ou-cavalo' },
  final: { mais: 'plano/rei-ativo' },
};

/** Cada traço com o número de quem se mede e o do grupo de comparação. */
export function Marcas(props: { marcas: Marca[]; perfil: Perfil; base: Perfil; grupo: string }) {
  return (
    <ul className="medidas">
      {props.marcas.map(({ traco, diferenca }) => {
        const texto = TEXTO_DO_TRACO[traco];
        return (
          <li key={traco}>
            <b>{diferenca > 0 ? texto.mais : texto.menos}</b>
            <span className="valor">{escreverMedida(traco, props.perfil[traco].media)}</span>
            <span className="suave">
              {texto.nome}. {props.grupo}: {escreverMedida(traco, props.base[traco].media)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function Aberturas(props: { titulo: string; lista: [nome: string, vezes: number][]; de: number }) {
  return (
    <>
      <h3>{props.titulo}</h3>
      <ul className="medidas">
        {props.lista.map(([nome, vezes]) => (
          <li key={nome}>
            <b>{nome}</b>
            <span className="valor">{Math.round((100 * vezes) / props.de)}%</span>
          </li>
        ))}
      </ul>
    </>
  );
}

export function Ficha({ id }: { id: string }) {
  const mestre = MESTRES.find((m) => m.id === id);
  const dados = useCarregado(
    useCallback(async () => {
      const { base, mestres } = await abrirEstilos();
      return { base, medido: mestres[id] };
    }, [id]),
  );
  if (!mestre) {
    return (
      <div className="pagina">
        <h1>Mestre não encontrado</h1>
        <a className="b" href="#/mestres">
          Ver os mestres
        </a>
      </div>
    );
  }
  const partidas = PARA_ADIVINHAR.filter((p) => p.mestre === id);
  const medido = dados?.medido;
  const marcas = dados && medido ? marcasDe(medido.perfil, dados.base) : [];
  const aulas = [
    ...new Set(
      marcas.flatMap(
        ({ traco, diferenca }) => AULAS[traco]?.[diferenca > 0 ? 'mais' : 'menos'] ?? [],
      ),
    ),
  ].slice(0, 3);
  return (
    <div className="pagina mestre">
      <header>
        <p>
          <a href="#/mestres">Mestres</a>
        </p>
        <div className="apresenta">
          <Retrato de={mestre} />
          <div>
            <h1>{mestre.nome}</h1>
            <p>{mestre.quem}</p>
          </div>
        </div>
        <a className="b forte" href={`#/jogar/${id}`}>
          Jogar contra a simulação
        </a>
      </header>
      {dados === undefined && <p>Abrindo as medidas</p>}
      {dados === null && <p role="alert">Não consegui abrir as medidas. Confira a internet.</p>}
      {dados && !medido && (
        <p>Não achei uma coleção de partidas para medir o estilo. A ficha fica sem os números.</p>
      )}
      {dados && medido && (
        <>
          <section aria-labelledby="estilo">
            <h2 id="estilo">Diferenças para os outros mestres</h2>
            {marcas.length ? (
              <Marcas
                marcas={marcas}
                perfil={medido.perfil}
                base={dados.base}
                grupo="Média dos mestres"
              />
            ) : (
              <p>Nas medidas deste app, o jogo fica perto da média dos mestres.</p>
            )}
            <p className="suave">
              Medido em {contar(medido.partidas, 'partida pública', 'partidas públicas')}, por
              contagem no tabuleiro.
              {NAO_SE_DISTINGUEM.has(id) &&
                ' Na conferência com partidas separadas, estas medidas não bastaram para distinguir este mestre dos outros.'}
            </p>
            {aulas.length > 0 && (
              <div className="atalhos">
                {aulas.map((a) => (
                  <a key={a} className="b" href={`#/licao/${a}`}>
                    {NOMES[a]}
                  </a>
                ))}
              </div>
            )}
          </section>
          <section aria-labelledby="aberturas">
            <h2 id="aberturas">Aberturas mais jogadas</h2>
            <Aberturas titulo="De brancas" lista={medido.nomes.brancas} de={medido.cores.brancas} />
            <Aberturas titulo="De pretas" lista={medido.nomes.pretas} de={medido.cores.pretas} />
          </section>
        </>
      )}
      {partidas.length > 0 && (
        <section aria-labelledby="partidas">
          <h2 id="partidas">Jogue por {mestre.nome}</h2>
          <ul className="lista curta">
            {partidas.map((p) => (
              <li key={p.id}>
                <a href={`#/mestres/adivinhe/${p.id}`}>
                  <span>
                    <b>
                      {p.brancas} x {p.pretas}
                    </b>
                    <span className="suave">{p.quando}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

const NOMES: Record<string, string> = {
  'teoria/quando-trocar': 'Aula: quando trocar peças',
  'teoria/gambito': 'Aula: o que é um gambito',
  'teoria/ataque-ao-rei': 'Aula: quando atacar o rei',
  'teoria/rei-seguro': 'Aula: rei seguro',
  'teoria/posto-avancado': 'Aula: posto avançado',
  'teoria/casas-fracas': 'Aula: casas fracas',
  'teoria/bispo-ou-cavalo': 'Aula: bispo ou cavalo',
  'plano/simplificar': 'Plano: simplificar',
  'plano/complicar': 'Plano: complicar',
  'plano/rei-ativo': 'Plano: rei ativo',
};
