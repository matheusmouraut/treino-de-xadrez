import { TRILHAS } from '@xadrez/content';
import { HABILIDADES, type MotivoDeEstudo, type Prioridade, temaDaSemana } from '@xadrez/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { LeituraDoTema } from '../biblioteca/LeituraDoTema.tsx';
import { banco, gravarEvento } from '../dados/banco.ts';
import { contar } from '../textos.ts';
import { passosDaTrilha } from '../treino/trilha.ts';

function motivo(m: MotivoDeEstudo): string {
  switch (m.tipo) {
    case 'custo':
      return `Falhou em ${contar(m.partidas, 'partida recente', 'partidas recentes')}`;
    case 'estado':
      return m.estado === 'revisar'
        ? 'Faz tempo que você não pratica'
        : m.estado === 'oscila'
          ? 'Às vezes sai, às vezes não'
          : 'O mapa mostra que precisa de treino';
    case 'incomodo':
      return 'Você contou que isso incomoda';
    case 'sondagem':
      return 'Ficou abaixo do seu nível na descoberta';
    case 'base':
      return `É a base de "${HABILIDADES[m.de].nome}"`;
  }
}
/** Por que isto agora. Sem motivo ainda, diz isso também. */
export const motivos = ({ motivos: lista }: Prioridade): string =>
  lista.length
    ? `${lista.map(motivo).join('. ')}.`
    : 'Ainda sei pouco sobre você, então começo pela base.';

export function Tema() {
  const dados = useLiveQuery(async () => {
    const eventos = await banco.eventos.toArray();
    const agora = Date.now();
    const tema = temaDaSemana(eventos, agora);
    return { tema, passos: passosDaTrilha(tema.habilidade, eventos, agora) };
  }, []);
  if (!dados) return <p className="pagina">Abrindo</p>;
  const { tema, passos } = dados;
  const proximo = passos.find((p) => !p.feito);
  return (
    <div className="pagina tema-da-semana">
      <header>
        <p className="suave">Tema da semana</p>
        <h1>{HABILIDADES[tema.habilidade].nome}</h1>
        <p className="texto">{TRILHAS[tema.habilidade].ideia}</p>
        <p className="texto">
          <b>Por que agora:</b> {tema.escolhido && 'você escolheu. '}
          {(!tema.escolhido || tema.motivos.length > 0) && motivos(tema)}
        </p>
      </header>
      <section aria-labelledby="trilha">
        <h2 id="trilha">Trilha</h2>
        <ol className="passos">
          {passos.map((p) => (
            <li key={p.href} data-estado={p.feito ? 'feito' : 'falta'}>
              <a href={p.href}>
                <i aria-hidden="true" />
                <span>
                  <b>{p.nome}</b>
                  <span>{p.porque}</span>
                </span>
                <span className="tempo">{p.feito ? 'Feito' : `${p.minutos} min`}</span>
              </a>
            </li>
          ))}
        </ol>
        {proximo ? (
          <a className="b forte" href={proximo.href}>
            Seguir a trilha
          </a>
        ) : (
          <p>Trilha completa nesta semana. O mapa confirma com o tempo e com partidas.</p>
        )}
      </section>
      <LeituraDoTema habilidade={tema.habilidade} />
      <section aria-labelledby="trocar">
        <h2 id="trocar">Trocar de tema</h2>
        <p>Vale até domingo. Na segunda eu sugiro de novo.</p>
        <ul className="lista curta">
          {tema.outros.map((o) => (
            <li key={o.habilidade}>
              <button
                type="button"
                className="escolher"
                onClick={() => {
                  void gravarEvento({ tipo: 'tema-escolhido', habilidade: o.habilidade });
                  scrollTo({ top: 0 });
                }}
              >
                <span>
                  <b>{HABILIDADES[o.habilidade].nome}</b>
                  <span className="suave">
                    {o.motivos.length ? motivos(o) : 'Ainda não sei como você vai nisso.'}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
