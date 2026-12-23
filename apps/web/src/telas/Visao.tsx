import { CASAS, corDaCasa, type Cor, distanciaDoCavalo, saltosDoCavalo } from '@xadrez/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { banco, gravarEvento } from '../dados/banco.ts';
import { tocar } from '../sons.ts';
import { Mesa } from '../tabuleiro/Mesa.tsx';
import { Tabuleiro } from '../tabuleiro/Tabuleiro.tsx';

export type ModoDeVisao = 'casas' | 'cores' | 'cavalo';
export const VISAO: Record<ModoDeVisao, { nome: string; como: string }> = {
  casas: { nome: 'Achar a casa', como: 'Leia o nome e toque na casa. Sem letras na borda.' },
  cores: { nome: 'Cor da casa', como: 'Clara ou escura? Responda sem ver o tabuleiro.' },
  cavalo: { nome: 'Caminho do cavalo', como: 'Leve o cavalo ao alvo pelo caminho mais curto.' },
};
const TEMPO_MS = 60_000;
const VAZIO = '8/8/8/8/8/8/8/8';
const sorteio = <T,>(lista: readonly T[]): T =>
  lista[Math.floor(Math.random() * lista.length)] as T;
const outraCasa = (menos: string) => sorteio(CASAS.filter((c) => c !== menos));

/** Um cavalo sozinho na casa, em FEN. */
function comCavalo(casa: string): string {
  const coluna = 'abcdefgh'.indexOf(casa.charAt(0));
  const fileira = Number(casa.charAt(1));
  const linha = `${coluna || ''}N${7 - coluna || ''}`;
  return Array.from({ length: 8 }, (_, i) => (8 - i === fileira ? linha : '8')).join('/');
}
/** Alvo a dois ou três saltos: dá para ver sem escrever. */
const novoAlvo = (de: string) =>
  sorteio(CASAS.filter((c) => [2, 3].includes(distanciaDoCavalo(de, c))));

export function Visao({ modo }: { modo: ModoDeVisao }) {
  const [rodada, setRodada] = useState(0);
  return <Rodada key={rodada} modo={modo} aoRepetir={() => setRodada(rodada + 1)} />;
}

function Rodada({ modo, aoRepetir }: { modo: ModoDeVisao; aoRepetir: () => void }) {
  const { nome, como } = VISAO[modo];
  const [lado] = useState<Cor>(() => sorteio(['white', 'black']));
  const [fim, setFim] = useState<number | null>(null);
  const [agora, setAgora] = useState(0);
  const [certos, setCertos] = useState(0);
  const [erros, setErros] = useState(0);
  const [alvo, setAlvo] = useState(() => (modo === 'cavalo' ? '' : sorteio(CASAS)));
  const [cavalo, setCavalo] = useState('d4');
  const [resta, setResta] = useState(0);
  const [recado, setRecado] = useState('');
  const gravou = useRef(false);
  const acabou = fim !== null && agora >= fim;

  const recorde = useLiveQuery(async () => {
    const eventos = await banco.eventos.where('tipo').equals('corrida-terminada').toArray();
    return Math.max(
      0,
      ...eventos.flatMap((e) =>
        e.tipo === 'corrida-terminada' && e.modo === modo ? [e.certos] : [],
      ),
    );
  }, [modo]);

  useEffect(() => {
    if (fim === null || acabou) return;
    const tique = setInterval(() => setAgora(Date.now()), 250);
    return () => clearInterval(tique);
  }, [fim, acabou]);
  useEffect(() => {
    if (!acabou || gravou.current) return;
    gravou.current = true;
    void gravarEvento({ tipo: 'corrida-terminada', modo, certos, erros });
  }, [acabou, modo, certos, erros]);

  const proximoCavalo = (de: string) => {
    const para = novoAlvo(de);
    setCavalo(de);
    setAlvo(para);
    setResta(distanciaDoCavalo(de, para));
  };
  const comecar = () => {
    if (modo === 'cavalo') proximoCavalo('d4');
    setAgora(Date.now());
    setFim(Date.now() + TEMPO_MS);
  };
  const acertou = () => {
    tocar('lance');
    setCertos(certos + 1);
    setRecado('Certo.');
  };
  const responder = (certo: boolean, correcao: string) => {
    if (certo) acertou();
    else {
      setErros(erros + 1);
      setRecado(correcao);
    }
    setAlvo(outraCasa(alvo));
  };
  const tocarCasa = (casa: string) => {
    if (fim === null || acabou) return;
    if (modo === 'casas') return responder(casa === alvo, `Você tocou em ${casa}, não em ${alvo}.`);
    if (casa === cavalo) return;
    if (!saltosDoCavalo(cavalo).includes(casa)) {
      return setRecado(`O cavalo de ${cavalo} não chega a ${casa} em um lance.`);
    }
    const falta = distanciaDoCavalo(casa, alvo);
    if (falta >= resta) {
      setErros(erros + 1);
      setRecado(`Por ${casa} o caminho fica mais longo. Tente outra casa.`);
      return;
    }
    if (falta) {
      setCavalo(casa);
      setResta(falta);
      setRecado('');
      return;
    }
    acertou();
    proximoCavalo(casa);
  };

  if (fim === null || acabou) {
    return (
      <div className="pagina esperando">
        <h1>{nome}</h1>
        {acabou ? (
          <>
            <p className="numero">{certos}</p>
            <p>
              {certos === 1 ? 'certo' : 'certos'} em um minuto, com {erros}{' '}
              {erros === 1 ? 'erro' : 'erros'}. Sua melhor marca é {Math.max(recorde ?? 0, certos)}.
            </p>
          </>
        ) : (
          <p>{como} Você tem um minuto.</p>
        )}
        <button
          type="button"
          className="b forte"
          onClick={() => (acabou ? aoRepetir() : comecar())}
        >
          {acabou ? 'De novo' : 'Começar'}
        </button>
        <a className="b" href="#/treinar/visao">
          Outros treinos de visão
        </a>
      </div>
    );
  }
  const segundos = Math.max(0, Math.ceil((fim - agora) / 1000));
  return (
    <Mesa
      solta
      titulo={nome}
      tabuleiro={
        modo === 'cores' ? (
          <div className="sem-tabuleiro">
            <p className="numero">{alvo}</p>
          </div>
        ) : (
          <Tabuleiro
            fen={modo === 'cavalo' ? comCavalo(cavalo) : VAZIO}
            orientacao={modo === 'cavalo' ? 'white' : lado}
            vez="white"
            coordenadas={false}
            ultimo={modo === 'cavalo' ? alvo + alvo : undefined}
            aoTocar={tocarCasa}
          />
        )
      }
    >
      <dl className="placar">
        <div>
          <dt>Certos</dt>
          <dd>{certos}</dd>
        </div>
        <div>
          <dt>Erros</dt>
          <dd>{erros}</dd>
        </div>
        <div>
          <dt>Tempo</dt>
          <dd>{segundos}</dd>
        </div>
      </dl>
      <div>
        <p className="titulo">{modo === 'cores' ? 'Clara ou escura?' : 'Toque em'}</p>
        {modo !== 'cores' && <p className="numero alvo">{alvo}</p>}
        {modo === 'cavalo' && (
          <p className="suave">
            Falta{resta === 1 ? '' : 'm'} {resta} {resta === 1 ? 'lance' : 'lances'}.
          </p>
        )}
        {modo === 'casas' && (
          <p className="suave">
            {lado === 'white'
              ? 'Brancas embaixo: a1 à esquerda.'
              : 'Pretas embaixo: h8 à esquerda.'}
          </p>
        )}
      </div>
      {modo === 'cores' && (
        <div className="acoes">
          {(['clara', 'escura'] as const).map((c) => (
            <button
              key={c}
              type="button"
              className="b forte"
              onClick={() =>
                responder(corDaCasa(alvo) === c, `A casa ${alvo} é ${corDaCasa(alvo)}.`)
              }
            >
              {c === 'clara' ? 'Clara' : 'Escura'}
            </button>
          ))}
        </div>
      )}
      <p role="status" className="recado-da-visao">
        {recado}
      </p>
      <a className="ligacao" href="#/treinar/visao">
        Sair
      </a>
    </Mesa>
  );
}

export function EscolherVisao() {
  return (
    <div className="pagina">
      <h1>Visão do tabuleiro</h1>
      <p>Um minuto por vez. Ver as casas sem pensar deixa a cabeça livre para calcular.</p>
      <ul className="lista curta">
        {(Object.keys(VISAO) as ModoDeVisao[]).map((m) => (
          <li key={m}>
            <a href={`#/treinar/visao/${m}`}>
              <span>
                <b>{VISAO[m].nome}</b>
                <span className="suave">{VISAO[m].como}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
      <a className="b" href="#/treinar">
        Voltar para Treinar
      </a>
    </div>
  );
}
