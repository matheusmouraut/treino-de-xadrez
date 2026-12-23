import { completa, lancePorExtenso, type Partida } from '@xadrez/core';
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { usePreferencias } from '../dados/preferencias.ts';
import { outraCor } from '../jogo/controle.ts';
import { Lances } from '../jogo/Lances.tsx';
import { Lado } from '../jogo/Lado.tsx';
import { irPara } from '../rotas.ts';
import { tocar } from '../sons.ts';
import { Promocao } from '../tabuleiro/Promocao.tsx';
import { Tabuleiro } from '../tabuleiro/Tabuleiro.tsx';
import { textoDoFim } from '../textos.ts';
import { marcarEmJogo } from './configuracao.ts';
import type { ControleDaSala } from './controle.ts';
import { guardarSala, type Registro } from './guardar.ts';

/** Toca o som do lance que acabou de aparecer. */
function useSons(partida: Partida, acabou: boolean) {
  const total = partida.lances.length;
  const antes = useRef({ total, acabou });
  useEffect(() => {
    const ultimo = partida.lances.at(-1);
    if (total > antes.current.total && ultimo) {
      tocar(/[+#]$/.test(ultimo.san) ? 'xeque' : ultimo.captura ? 'captura' : 'lance');
    }
    if (acabou && !antes.current.acabou) tocar('fim');
    antes.current = { total, acabou };
  }, [partida, total, acabou]);
}

/** Tabuleiro de uma partida contra pessoa, daqui ou do Lichess. */
export function Mesa(props: {
  controle: ControleDaSala;
  rota: string;
  registro: Registro;
  revanche?: boolean;
}) {
  const { controle, rota, registro } = props;
  const { sala, cor, partida, relogio, ligacao, recado } = useSyncExternalStore(
    controle.ouvir,
    controle.estado,
  );
  const preferencias = usePreferencias();
  const [vendoAntes, setVendoAntes] = useState<number | null>(null);
  const [girado, setGirado] = useState(false);
  const [promocao, setPromocao] = useState<{ de: string; para: string } | null>(null);
  const [versao, setVersao] = useState(0);
  const desistir = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    controle.comecar();
    return () => controle.suspender();
  }, [controle]);

  const { fim, proxima } = sala;
  const cheia = completa(sala);
  const correndo = cheia && !fim;
  useEffect(() => marcarEmJogo(correndo ? rota : null), [correndo, rota]);
  useEffect(() => {
    if (fim) void guardarSala(controle.estado().sala, cor, registro);
    // Só quando acaba: o resto não muda durante a partida.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fim, controle, cor]);
  useEffect(() => {
    if (proxima) irPara(`sala/${proxima}`, { trocar: true });
  }, [proxima]);
  useSons(partida, !!fim);

  const total = partida.lances.length;
  const vendo = Math.min(vendoAntes ?? total, total);
  const noFim = vendo === total;
  const orientacao = girado ? outraCor(cor) : cor;
  const rival = sala.nomes[outraCor(cor)] ?? 'A outra pessoa';
  const destinos = useMemo(() => partida.destinos() as Map<string, string[]>, [partida]);
  const minhaVez = correndo && partida.vez === cor;
  const enviar = (uci: string) => {
    setPromocao(null);
    if (!controle.jogar(uci)) setVersao((v) => v + 1);
  };
  const ver = (n: number) => {
    const alvo = Math.min(total, Math.max(0, n));
    setVendoAntes(alvo === total ? null : alvo);
  };
  const posicao = partida.posicoes[vendo];
  const ultimo = partida.lances.at(-1);
  const ofertaDele = sala.empate === outraCor(cor);

  if (!cheia)
    return (
      <Esperando
        id={sala.id}
        fechada={!!fim}
        aoFechar={() => controle.pedir({ tipo: 'desistir' })}
      />
    );

  const situacao: ReactNode = fim
    ? total < 2 && fim.motivo === 'não informado'
      ? 'Partida cancelada'
      : textoDoFim(fim, cor)
    : minhaVez
      ? partida.posicao.isCheck()
        ? 'Sua vez, você está em xeque'
        : 'Sua vez'
      : `Vez de ${rival}`;
  const detalhe =
    recado ||
    (ligacao === 'religando' && !fim
      ? 'Religando. O relógio é o do servidor e continua correndo.'
      : ofertaDele
        ? `${rival} oferece empate.`
        : sala.empate === cor
          ? 'Você ofereceu empate.'
          : correndo && total < 2
            ? 'O relógio começa depois de um lance de cada lado.'
            : fim && sala.revanche.includes(outraCor(cor))
              ? `${rival} quer revanche.`
              : fim && sala.revanche.includes(cor)
                ? `Esperando ${rival} aceitar a revanche.`
                : '');
  return (
    <div className="mesa">
      <h1 className="oculto">Partida contra {rival}</h1>
      <div className="tab-e-lados">
        <Lado
          nome={orientacao === cor ? rival : 'Você'}
          cor={outraCor(orientacao)}
          partida={partida}
          relogio={relogio}
        />
        <div className="area-do-tabuleiro">
          <Tabuleiro
            fen={partida.fenEm(vendo)}
            orientacao={orientacao}
            vez={posicao?.turn ?? 'white'}
            xeque={posicao?.isCheck() ?? false}
            ultimo={partida.lances[vendo - 1]?.uci}
            minhaCor={minhaVez && noFim && !promocao ? cor : undefined}
            destinos={destinos}
            aoJogar={(de, para) =>
              partida.ehPromocao(de, para) ? setPromocao({ de, para }) : enviar(de + para)
            }
            coordenadas={preferencias.coordenadas}
            mostrarDestinos={preferencias.destinos}
            versao={versao}
          />
          {promocao && (
            <Promocao
              casa={promocao.para}
              cor={cor}
              orientacao={orientacao}
              aoEscolher={(letra) => enviar(promocao.de + promocao.para + letra)}
              aoCancelar={() => {
                setPromocao(null);
                setVersao((v) => v + 1);
              }}
            />
          )}
        </div>
        <Lado
          nome={orientacao === cor ? 'Você' : rival}
          cor={orientacao}
          partida={partida}
          relogio={relogio}
        />
      </div>
      <div className="painel">
        <div className="situacao" data-fim={!!fim}>
          <p className="titulo" role="status">
            {situacao}
          </p>
          <p className="suave" aria-live="polite">
            {detalhe}
          </p>
          <p className="oculto" aria-live="assertive">
            {ultimo && ultimo.cor !== cor && `${rival}: ${lancePorExtenso(ultimo.san)}`}
          </p>
        </div>
        <Lances lances={partida.lances} vendo={vendo} aoVer={ver} />
        {fim ? (
          <div className="acoes">
            <a className="b" href="#/jogar">
              Sair
            </a>
            {props.revanche && (
              <button
                type="button"
                className="b"
                disabled={sala.revanche.includes(cor)}
                onClick={() => void controle.pedir({ tipo: 'revanche' })}
              >
                {sala.revanche.includes(outraCor(cor)) ? 'Aceitar revanche' : 'Revanche'}
              </button>
            )}
            {total >= 4 && (
              <a className="b forte" href={`#/revisao/${registro.id}`}>
                Revisar
              </a>
            )}
          </div>
        ) : (
          <div className="acoes">
            <button type="button" className="b" onClick={() => setGirado(!girado)}>
              Girar
            </button>
            {ofertaDele && (
              <button
                type="button"
                className="b"
                onClick={() => void controle.pedir({ tipo: 'recusar' })}
              >
                Recusar
              </button>
            )}
            <button
              type="button"
              className="b"
              disabled={total < 2 || sala.empate === cor}
              onClick={() => void controle.pedir({ tipo: 'empate' })}
            >
              {ofertaDele ? 'Aceitar empate' : 'Empate'}
            </button>
            <button type="button" className="b" onClick={() => desistir.current?.showModal()}>
              Desistir
            </button>
          </div>
        )}
      </div>
      <dialog ref={desistir} className="menu" aria-labelledby="desistir">
        <form method="dialog">
          <h2 id="desistir">Desistir da partida?</h2>
          <p>{rival} ganha.</p>
          <button className="b">Continuar jogando</button>
          <button className="b forte" onClick={() => void controle.pedir({ tipo: 'desistir' })}>
            Desistir
          </button>
        </form>
      </dialog>
    </div>
  );
}

function Esperando(props: { id: string; fechada: boolean; aoFechar: () => Promise<void> }) {
  const link = `${location.origin}${location.pathname}#/sala/${props.id}`;
  const [aviso, setAviso] = useState('');
  const mandarLink = useCallback(async () => {
    try {
      if (navigator.share) await navigator.share({ title: 'Partida de xadrez', url: link });
      else {
        await navigator.clipboard.writeText(link);
        setAviso('Link copiado.');
      }
    } catch (e) {
      // Fechar a janela de compartilhar não é erro.
      if ((e as Error).name !== 'AbortError') setAviso('Selecione o link e copie.');
    }
  }, [link]);
  if (props.fechada) {
    return (
      <div className="pagina">
        <h1>Convite cancelado</h1>
        <a className="b" href="#/jogar/amigo">
          Criar outro
        </a>
      </div>
    );
  }
  return (
    <div className="pagina">
      <h1>Mande o link</h1>
      <p role="status">Esperando a outra pessoa abrir. Deixe esta tela aberta.</p>
      <label className="entrada">
        <span>Link da partida</span>
        <input readOnly value={link} onFocus={(e) => e.target.select()} />
      </label>
      <div className="atalhos">
        <button type="button" className="b forte" onClick={() => void mandarLink()}>
          Mandar o link
        </button>
        <button type="button" className="b" onClick={() => void props.aoFechar()}>
          Cancelar o convite
        </button>
      </div>
      <p aria-live="polite">{aviso}</p>
      <p className="suave">Quem tiver o link entra. O convite vale por um dia.</p>
    </div>
  );
}
