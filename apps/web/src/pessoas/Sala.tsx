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
import { relogioLegivel, textoDoFim } from '../textos.ts';
import { apoioDaSala } from './acompanhar.ts';
import { marcarEmJogo } from './configuracao.ts';
import { ControleDaSala } from './controle.ts';
import { CampoDoNome } from './Convidar.tsx';
import { guardarSala } from './guardar.ts';
import { guardarNome, lerNome } from './nome.ts';
import { type Convite, entrarSeFaltar, Falhou, mandar, verSala, type Vista } from './servidor.ts';

type Aberta =
  | { tipo: 'abrindo' }
  | { tipo: 'convite'; convite: Convite }
  | { tipo: 'dentro'; vista: Vista; eu: string }
  | { tipo: 'erro'; texto: string };

export function TelaDaSala({ id }: { id: string }) {
  const [aberta, setAberta] = useState<Aberta>({ tipo: 'abrindo' });
  const [vez, setVez] = useState(0);
  useEffect(() => {
    let vale = true;
    const abrir = async (): Promise<Aberta> => {
      const eu = await entrarSeFaltar();
      const r = await verSala(id);
      return 'convite' in r
        ? { tipo: 'convite', convite: r.convite }
        : { tipo: 'dentro', vista: r, eu };
    };
    abrir().then(
      (a) => vale && setAberta(a),
      (e: unknown) =>
        vale &&
        setAberta({
          tipo: 'erro',
          texto: e instanceof Falhou ? e.message : 'Não consegui abrir a partida.',
        }),
    );
    return () => {
      vale = false;
    };
  }, [id, vez]);

  if (aberta.tipo === 'abrindo') return <p className="pagina">Abrindo a partida</p>;
  if (aberta.tipo === 'erro') {
    return (
      <div className="pagina">
        <h1>Partida por link</h1>
        <p role="alert">{aberta.texto}</p>
        <div className="atalhos">
          <button type="button" className="b forte" onClick={() => setVez(vez + 1)}>
            Tentar de novo
          </button>
          <a className="b" href="#/jogar">
            Ir para Jogar
          </a>
        </div>
      </div>
    );
  }
  if (aberta.tipo === 'convite') {
    return (
      <Aceitar
        convite={aberta.convite}
        aoAceitar={async (nome) => {
          const eu = await entrarSeFaltar();
          const vista = await mandar(id, { tipo: 'entrar', nome });
          setAberta({ tipo: 'dentro', vista, eu });
        }}
      />
    );
  }
  return <Mesa vista={aberta.vista} eu={aberta.eu} />;
}

function Aceitar(props: { convite: Convite; aoAceitar: (nome: string) => Promise<void> }) {
  const { de, cor, ritmo } = props.convite;
  const [nome, setNome] = useState(lerNome);
  const [erro, setErro] = useState('');
  const [entrando, setEntrando] = useState(false);
  const aceitar = async () => {
    setEntrando(true);
    guardarNome(nome);
    try {
      await props.aoAceitar(nome);
    } catch (e) {
      setErro(e instanceof Falhou ? e.message : 'Não consegui entrar.');
      setEntrando(false);
    }
  };
  return (
    <div className="pagina">
      <h1>Convite para jogar</h1>
      <p>
        {de ?? 'Alguém'} chamou você para uma partida de {relogioLegivel(ritmo.base)}
        {ritmo.acrescimo > 0 && `, com ${ritmo.acrescimo / 1000} segundos por lance`}. Você joga de{' '}
        {cor === 'white' ? 'brancas' : 'pretas'}.
      </p>
      <form
        className="importar"
        onSubmit={(e) => {
          e.preventDefault();
          void aceitar();
        }}
      >
        <CampoDoNome nome={nome} aoMudar={setNome} />
        <button type="submit" className="b forte" disabled={entrando}>
          {entrando ? 'Entrando' : 'Aceitar e jogar'}
        </button>
        <p role="alert" className="erro">
          {erro}
        </p>
      </form>
    </div>
  );
}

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

function Mesa({ vista, eu }: { vista: Vista; eu: string }) {
  const [controle] = useState(() => new ControleDaSala(vista, eu, apoioDaSala));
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
  useEffect(() => marcarEmJogo(correndo ? sala.id : null), [correndo, sala.id]);
  useEffect(() => {
    if (fim) void guardarSala(controle.estado().sala, cor);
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
    ? textoDoFim(fim, cor)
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
            <button
              type="button"
              className="b"
              disabled={sala.revanche.includes(cor)}
              onClick={() => void controle.pedir({ tipo: 'revanche' })}
            >
              {sala.revanche.includes(outraCor(cor)) ? 'Aceitar revanche' : 'Revanche'}
            </button>
            {total >= 4 && (
              <a className="b forte" href={`#/revisao/${sala.id}`}>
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
