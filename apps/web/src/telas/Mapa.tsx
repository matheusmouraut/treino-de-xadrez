import {
  type Area,
  AREAS,
  type Estado,
  faltaParaFirme,
  HABILIDADES,
  montarMapa,
  type NoMapa,
  provasDosEventos,
} from '@xadrez/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { banco } from '../dados/banco.ts';
import { dataCurta } from '../textos.ts';

const ESTADOS: Record<Estado, string> = {
  'nao-sei': 'Ainda não sei',
  treinar: 'Precisa de treino',
  oscila: 'Oscila',
  'indo-bem': 'Indo bem',
  firme: 'Firme',
  revisar: 'Vale revisar',
};
const NO_RESUMO: Record<Estado, string> = {
  'nao-sei': '',
  treinar: 'para treinar',
  oscila: 'oscila',
  'indo-bem': 'indo bem',
  firme: 'firme',
  revisar: 'para revisar',
};
/** Ordem do que mais pede atenção, para o resumo da área. */
const ATENCAO: Estado[] = ['treinar', 'revisar', 'oscila', 'indo-bem', 'firme'];

const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** O painel de azulejos: cada peça é uma habilidade, e se completa com as provas. */
export function Mapa() {
  const dados = useLiveQuery(async () => {
    const [eventos, partidas, analises] = await Promise.all([
      banco.eventos.where('tipo').anyOf('partida-analisada', 'momento-revisto').toArray(),
      banco.partidas.orderBy('atualizada').reverse().toArray(),
      banco.analises.toCollection().primaryKeys(),
    ]);
    const revistas = new Set(analises);
    const terminadas = partidas.filter((p) => p.fim && p.lances.length >= 4);
    return {
      provas: provasDosEventos(eventos),
      existem: new Set(partidas.map((p) => p.id)),
      porRever: terminadas.filter((p) => !revistas.has(p.id)),
      agora: Date.now(),
    };
  }, []);
  const mapa = useMemo(() => (dados ? montarMapa(dados.provas, dados.agora) : []), [dados]);
  if (!dados) return null;

  const { porRever, existem } = dados;
  const conhecidas = mapa.filter((x) => x.estado !== 'nao-sei').length;
  return (
    <section className="mapa" aria-labelledby="mapa">
      <h2 id="mapa">O que você sabe</h2>
      <p>
        {conhecidas === 0
          ? 'O mapa se forma com as partidas que você revisa. Uma só não basta para concluir nada.'
          : `${contar(conhecidas, 'habilidade com resposta', 'habilidades com resposta')} de ${mapa.length}.`}
      </p>
      {porRever[0] && (
        <a className="b forte" href={`#/revisao/${porRever[0].id}`}>
          Revisar a última partida
        </a>
      )}
      {porRever.length > 1 && (
        <p className="suave">{porRever.length} partidas ainda sem revisão.</p>
      )}
      <div className="areas">
        {(Object.keys(AREAS) as Area[]).map((area) => {
          const nos = mapa.filter((x) => HABILIDADES[x.habilidade].area === area);
          const partes = ATENCAO.map((e) => [e, nos.filter((x) => x.estado === e).length] as const)
            .filter(([, n]) => n > 0)
            .map(([e, n]) => `${n} ${NO_RESUMO[e]}`);
          return (
            <details key={area}>
              <summary>
                <span>
                  <b>{AREAS[area]}</b>
                  <span className="suave">
                    {partes.length ? `${partes.join(', ')}, de ${nos.length}` : ESTADOS['nao-sei']}
                  </span>
                </span>
                <span className="ladrilhos" aria-hidden="true">
                  {nos.map((x) => (
                    <i key={x.habilidade} data-estado={x.estado} />
                  ))}
                </span>
              </summary>
              <ul>
                {nos.map((no) => (
                  <Linha key={no.habilidade} no={no} existem={existem} />
                ))}
              </ul>
            </details>
          );
        })}
      </div>
    </section>
  );
}

function Linha({ no, existem }: { no: NoMapa; existem: Set<string> }) {
  const { provas, estado } = no;
  const certas = provas.filter((p) => p.acertou).length;
  const erros = provas.length - certas;
  const ultima = provas.at(-1);
  const falta = estado === 'indo-bem' ? faltaParaFirme(provas) : [];
  // Os erros vêm antes: são eles que explicam o que treinar.
  const paraVer = [...provas]
    .reverse()
    .sort((a, b) => Number(a.acertou) - Number(b.acertou))
    .filter((p) => existem.has(p.fonte))
    .filter((p, i, todas) => todas.findIndex((q) => q.fonte === p.fonte) === i)
    .slice(0, 3);
  return (
    <li>
      <i data-estado={estado} aria-hidden="true" />
      <div>
        <p>
          <b>{HABILIDADES[no.habilidade].nome}</b>
          <span>{ESTADOS[estado]}</span>
        </p>
        <p className="suave">
          {ultima
            ? `${contar(certas, 'acerto', 'acertos')} e ${contar(erros, 'erro', 'erros')}, o último em ${dataCurta(ultima.quando)}.`
            : 'Ainda não apareceu em uma partida revisada.'}
          {falta.length > 0 && ` Para firmar: ${falta.join(' e ')}.`}
        </p>
        {paraVer.length > 0 && (
          <p className="provas">
            {paraVer.map((p) => (
              <a
                key={p.fonte}
                href={`#/revisao/${p.fonte}${p.lances?.[0] === undefined ? '' : `/${p.lances[0] + 1}`}`}
              >
                {p.acertou ? 'Acerto' : 'Erro'} de {dataCurta(p.quando)}
              </a>
            ))}
          </p>
        )}
      </div>
    </li>
  );
}
