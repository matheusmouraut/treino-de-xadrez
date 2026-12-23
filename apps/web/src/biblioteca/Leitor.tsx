import { type BlocoDoLivro, type Quadro, quadrosDo, semMarcas } from '@xadrez/content';
import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { banco, type Marca } from '../dados/banco.ts';
import { usePreferencias } from '../dados/preferencias.ts';
import { escreverLance } from '../jogo/Lances.tsx';
import { Miniatura, Tabuleiro } from '../tabuleiro/Tabuleiro.tsx';
import { guardarCartao } from '../treino/dados.ts';
import {
  abrirObra,
  enderecoDa,
  guardarLeitura,
  guardarMarca,
  idDaMarca,
  type Obra,
} from './dados.ts';
import { Texto } from './Texto.tsx';

export function TelaDoLeitor(props: { id: string; secao: string; bloco: number | null }) {
  const { id } = props;
  const [obra, setObra] = useState<Obra | null>();
  const [falhou, setFalhou] = useState(false);
  useEffect(() => {
    let vale = true;
    abrirObra(id).then(
      (o) => vale && setObra(o),
      () => vale && setFalhou(true),
    );
    return () => {
      vale = false;
    };
  }, [id]);
  if (falhou) {
    return (
      <div className="pagina">
        <h1>O livro não abriu</h1>
        <p role="alert">Confira a internet. Depois da primeira vez, ele abre sem ela.</p>
        <a className="b" href="#/biblioteca">
          Voltar para a biblioteca
        </a>
      </div>
    );
  }
  if (obra === undefined) return <p className="pagina">Abrindo</p>;
  if (!obra?.secoes.some((s) => s.id === props.secao)) {
    return (
      <div className="pagina">
        <h1>Seção não encontrada</h1>
        <a className="b" href="#/biblioteca">
          Voltar para a biblioteca
        </a>
      </div>
    );
  }
  return <Ler obra={obra} secao={props.secao} comeco={props.bloco} />;
}

/** Um ponto do texto que o tabuleiro mostra: um diagrama ou um lance. */
type Ponto = {
  bloco: number;
  /** Ordem do lance dentro do bloco. */
  qual: number;
  quadro: Quadro;
  arvore?: number;
  no?: number;
  /** Como o livro imprimiu, em notação antiga. */
  impresso?: string;
};

function pontosDe(obra: Obra, de: number, ate: number): Ponto[] {
  const quadros = new Map<number, ReturnType<typeof quadrosDo>>();
  const quadroDe = (arvore: number, no: number): Quadro | null => {
    const ramo = obra.arvores[arvore];
    if (!ramo) return null;
    const pronto = quadros.get(arvore) ?? quadrosDo(ramo);
    quadros.set(arvore, pronto);
    return pronto(no);
  };
  return obra.blocos.slice(de, ate).flatMap((b, i): Ponto[] => {
    const bloco = de + i;
    const { arvore } = b;
    if (b.t === 'diagrama') {
      const quadro = (arvore !== undefined && quadroDe(arvore, b.no ?? -1)) || {
        fen: b.fen,
        vez: b.fen.split(' ')[1] === 'b' ? 'black' : 'white',
        xeque: false,
      };
      return [{ bloco, qual: 0, quadro, ...(arvore !== undefined && { arvore, no: b.no ?? -1 }) }];
    }
    if (arvore === undefined) return [];
    const impressos = [...b.en.matchAll(/\[\[\d+\|([^\]]*)\]\]/g)].map((m) => m[1]);
    return [...b.pt.matchAll(/\[\[(\d+)/g)].flatMap(([, n], qual): Ponto[] => {
      const no = Number(n);
      const quadro = quadroDe(arvore, no);
      const impresso = impressos[qual];
      return quadro ? [{ bloco, qual, quadro, arvore, no, ...(impresso && { impresso }) }] : [];
    });
  });
}

const CURTO = 40;

function Ler(props: { obra: Obra; secao: string; comeco: number | null }) {
  const { obra, comeco } = props;
  const onde = obra.secoes.findIndex((s) => s.id === props.secao);
  const secao = obra.secoes[onde] as Obra['secoes'][number];
  const { coordenadas, figuras } = usePreferencias();
  const pontos = useMemo(() => pontosDe(obra, secao.de, secao.ate), [obra, secao]);
  const [atual, setAtual] = useState(() => {
    const i = comeco === null ? 0 : pontos.findIndex((p) => p.bloco >= comeco);
    return Math.max(0, i);
  });
  const [original, setOriginal] = useState(false);
  const [girado, setGirado] = useState(false);
  const [aberto, setAberto] = useState<number | null>(null);
  const [nota, setNota] = useState<{ bloco: number; numero: number } | null>(null);
  const [recado, setRecado] = useState('');
  const texto = useRef<HTMLDivElement>(null);
  const fixo = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDialogElement>(null);
  const ponto = pontos[atual];
  const marcas = useLiveQuery(
    async () =>
      new Map(
        (await banco.marcas.where('livro').equals(obra.id).toArray()).map((m) => [m.bloco, m]),
      ),
    [obra.id],
  );

  /** Deixa o bloco logo abaixo do tabuleiro fixo. */
  const rolarAte = useCallback((bloco: number, como: ScrollLogicalPosition) => {
    document.getElementById(`bloco-${bloco}`)?.scrollIntoView({ block: como });
  }, []);
  const chegar = useEffectEvent(() => {
    if (comeco === null) scrollTo(0, 0);
    else rolarAte(comeco, 'start');
  });
  useEffect(() => chegar(), []);

  // A altura do que fica fixo no topo, para o texto não parar embaixo do tabuleiro.
  useEffect(() => {
    const caixa = fixo.current;
    if (!caixa) return;
    const medir = () => {
      const emCima = getComputedStyle(caixa).position === 'sticky' && innerWidth < innerHeight;
      document.documentElement.style.setProperty(
        '--alto-do-leitor',
        `${emCima ? caixa.offsetHeight : 0}px`,
      );
    };
    const olho = new ResizeObserver(medir);
    olho.observe(caixa);
    return () => {
      olho.disconnect();
      document.documentElement.style.removeProperty('--alto-do-leitor');
    };
  }, []);

  // Guarda onde a pessoa parou, sem gravar a cada pixel.
  useEffect(() => {
    let espera = 0;
    const gravar = () => {
      const linha = (fixo.current?.getBoundingClientRect().bottom ?? 0) + 8;
      const emCima = innerWidth < innerHeight ? linha : 8;
      const visivel = [...(texto.current?.querySelectorAll('[data-bloco]') ?? [])].find(
        (e) => e.getBoundingClientRect().bottom > emCima,
      );
      const bloco = Number(visivel?.getAttribute('data-bloco') ?? secao.de);
      void guardarLeitura({ livro: obra.id, secao: secao.id, bloco });
    };
    const aoRolar = () => {
      clearTimeout(espera);
      espera = window.setTimeout(gravar, 500);
    };
    aoRolar();
    addEventListener('scroll', aoRolar, { passive: true });
    return () => {
      clearTimeout(espera);
      removeEventListener('scroll', aoRolar);
    };
  }, [obra.id, secao]);

  const ir = (n: number) => {
    const alvo = pontos[n];
    if (!alvo) return;
    setAtual(n);
    setRecado('');
    rolarAte(alvo.bloco, 'nearest');
  };
  const aoTeclar = useEffectEvent((e: KeyboardEvent) => {
    const { target } = e;
    // No tabuleiro as setas movem o cursor, e no campo, o texto.
    if (target instanceof Element && target.closest('textarea, input, .tabuleiro, dialog')) return;
    if (e.key === 'ArrowRight') ir(atual + 1);
    if (e.key === 'ArrowLeft') ir(atual - 1);
  });
  useEffect(() => {
    addEventListener('keydown', aoTeclar);
    return () => removeEventListener('keydown', aoTeclar);
  }, []);

  const ramo = obra.arvores[ponto?.arvore ?? -1];
  const pai = ramo && ponto?.no !== undefined ? ramo.nos[ponto.no]?.[0] : undefined;
  const piora = !!ramo?.piora?.includes(ponto?.no ?? -1);
  const { quadro } = ponto ?? {};

  const guardarNaRevisao = async () => {
    menu.current?.close();
    if (!ramo || pai === undefined || !quadro?.uci || !ponto) return;
    const antes = quadrosDo(ramo)(pai);
    await guardarCartao('livro', {
      id: `livro-${obra.id}-${ponto.arvore}-${ponto.no}`,
      fen: antes.fen,
      lances: [quadro.uci],
      cor: antes.vez,
      temas: [],
      rating: null,
      titulo: `Ache o lance que está em ${obra.titulo}, ${secao.titulo}`,
      aceitaOutro: true,
    });
    setRecado('Lance guardado na revisão.');
  };

  const [anterior, seguinte] = [obra.secoes[onde - 1], obra.secoes[onde + 1]];
  const temPosicao = pontos.length > 0;
  return (
    <div className="leitor" data-tabuleiro={temPosicao}>
      {temPosicao && quadro && (
        <div className="fixo" ref={fixo}>
          <div className="area-do-tabuleiro">
            <Tabuleiro
              fen={quadro.fen}
              vez={quadro.vez}
              xeque={quadro.xeque}
              ultimo={quadro.uci}
              orientacao={girado ? 'black' : 'white'}
              coordenadas={coordenadas}
              nome="Tabuleiro do livro"
            />
          </div>
          <div className="controle">
            <button
              type="button"
              className="b"
              aria-label="Lance anterior do texto"
              disabled={!atual}
              onClick={() => ir(atual - 1)}
            >
              ◀
            </button>
            <p role="status">
              <b>
                {quadro.san
                  ? `${quadro.numero} ${escreverLance(quadro.san, figuras)}`
                  : quadro.vez === 'white'
                    ? 'Brancas jogam'
                    : 'Pretas jogam'}
              </b>
              <span className="suave">
                {recado ||
                  (piora
                    ? 'O Stockfish reprova este lance'
                    : ponto?.impresso
                      ? `No original: ${ponto.impresso}`
                      : '')}
              </span>
            </p>
            <button
              type="button"
              className="b"
              aria-label="Próximo lance do texto"
              disabled={atual >= pontos.length - 1}
              onClick={() => ir(atual + 1)}
            >
              ▶
            </button>
            <button
              type="button"
              className="b"
              aria-label="Mais opções"
              onClick={() => menu.current?.showModal()}
            >
              ⋯
            </button>
          </div>
          <dialog ref={menu} className="menu" aria-label="Mais opções">
            <form method="dialog">
              <button className="b" onClick={() => setGirado(!girado)}>
                Girar o tabuleiro
              </button>
              <a className="b" href={`#/analise/fen/${encodeURIComponent(quadro.fen)}`}>
                Analisar esta posição
              </a>
              {quadro.uci && !piora && (
                <button type="button" className="b" onClick={() => void guardarNaRevisao()}>
                  Guardar este lance na revisão
                </button>
              )}
              <button className="b forte">Fechar</button>
            </form>
          </dialog>
        </div>
      )}
      <div className="texto-do-livro" ref={texto}>
        <header>
          <p>
            <a href={`#/biblioteca/livro/${obra.id}`}>{obra.titulo}</a>
          </p>
          <h1>{secao.titulo}</h1>
          {secao.detalhe && <p className="suave">{secao.detalhe}</p>}
          {obra.autor && (
            <button
              type="button"
              className="b"
              aria-pressed={original}
              onClick={() => setOriginal(!original)}
            >
              Original em inglês
            </button>
          )}
        </header>
        {obra.blocos.slice(secao.de, secao.ate).map((b, i) => {
          const bloco = secao.de + i;
          return (
            <Bloco
              key={bloco}
              b={b}
              bloco={bloco}
              obra={obra}
              tituloDaSecao={secao.titulo}
              original={original}
              ponto={ponto?.bloco === bloco ? ponto.qual : undefined}
              marca={marcas?.get(bloco)}
              aberto={aberto === bloco}
              nota={nota?.bloco === bloco ? nota.numero : null}
              aoAbrir={() => setAberto(aberto === bloco ? null : bloco)}
              aoNota={(numero) =>
                setNota(nota?.bloco === bloco && nota.numero === numero ? null : { bloco, numero })
              }
              aoVer={(qual) => ir(pontos.findIndex((p) => p.bloco === bloco && p.qual === qual))}
              aoMarcar={(escrita) =>
                void guardarMarca({
                  livro: obra.id,
                  secao: secao.id,
                  bloco,
                  texto: textoPuro(obra, b),
                  nota: escrita,
                })
              }
            />
          );
        })}
        <Fim
          aoChegar={() =>
            void guardarLeitura({ livro: obra.id, secao: secao.id, bloco: secao.ate - 1 }, true)
          }
        />
        <nav className="acoes" aria-label="Seções">
          {anterior && (
            <a className="b" href={enderecoDa(obra.id, anterior.id)}>
              Anterior
            </a>
          )}
          {seguinte ? (
            <a className="b forte" href={enderecoDa(obra.id, seguinte.id)}>
              Próxima: {seguinte.titulo}
            </a>
          ) : (
            <a className="b forte" href={`#/biblioteca/livro/${obra.id}`}>
              Voltar ao sumário
            </a>
          )}
        </nav>
      </div>
    </div>
  );
}

/** Avisa uma vez quando o fim da seção aparece na tela. */
function Fim({ aoChegar }: { aoChegar: () => void }) {
  const caixa = useRef<HTMLSpanElement>(null);
  const chegar = useEffectEvent(aoChegar);
  useEffect(() => {
    if (!caixa.current) return;
    const olho = new IntersectionObserver(([visto]) => {
      if (!visto?.isIntersecting) return;
      olho.disconnect();
      chegar();
    });
    olho.observe(caixa.current);
    return () => olho.disconnect();
  }, []);
  return <span ref={caixa} />;
}

const sanDe = (obra: Obra, b: BlocoDoLivro) => (no: number) =>
  obra.arvores[b.arvore ?? -1]?.nos[no]?.[2] ?? '';
export const textoPuro = (obra: Obra, b: BlocoDoLivro) =>
  b.t === 'diagrama' ? `Diagrama ${b.numero}` : semMarcas(b.pt, sanDe(obra, b));

function Bloco(props: {
  b: BlocoDoLivro;
  bloco: number;
  obra: Obra;
  tituloDaSecao: string;
  original: boolean;
  ponto: number | undefined;
  marca: Marca | undefined;
  aberto: boolean;
  nota: number | null;
  aoAbrir: () => void;
  aoNota: (numero: number) => void;
  aoVer: (qual: number) => void;
  aoMarcar: (nota: string) => void;
}) {
  const { b, bloco, obra, original, marca, aberto } = props;
  const comum = { id: `bloco-${bloco}`, 'data-bloco': bloco };
  if (b.t === 'diagrama') {
    return (
      <button
        type="button"
        {...comum}
        className="diagrama"
        aria-current={props.ponto === undefined ? undefined : 'true'}
        onClick={() => props.aoVer(0)}
      >
        <Miniatura fen={b.fen} />
        <span>
          <b>Diagrama {b.numero}</b>
          <span className="suave">
            {b.fen.split(' ')[1] === 'b' ? 'Pretas jogam' : 'Brancas jogam'}, página {b.pagina}
          </span>
        </span>
      </button>
    );
  }
  const lido = original && b.en ? b.en : b.pt;
  const texto = (
    <Texto
      texto={lido}
      san={sanDe(obra, b)}
      atual={props.ponto}
      aoVer={props.aoVer}
      aoNota={props.aoNota}
    />
  );
  const lingua = original && b.en ? 'en' : undefined;
  if (b.t === 'titulo') {
    // O título da seção já está no alto.
    if (b.pt === props.tituloDaSecao) return null;
    return (
      <h2 {...comum} lang={lingua}>
        {texto}
      </h2>
    );
  }
  if (b.t === 'lances') {
    return (
      <p {...comum} className="linha-de-lances" lang={lingua}>
        {texto}
      </p>
    );
  }
  const podeMarcar = b.pt.length > CURTO;
  return (
    <div {...comum} className="paragrafo" data-marcado={!!marca}>
      <p lang={lingua}>{texto}</p>
      {podeMarcar && (
        <button
          type="button"
          className="margem"
          aria-expanded={aberto}
          aria-label={marca ? 'Parágrafo marcado. Abrir opções' : 'Marcar ou anotar este parágrafo'}
          onClick={props.aoAbrir}
        >
          <svg viewBox="0 0 16 20" aria-hidden="true">
            <path d="M2 1h12v18l-6-5-6 5z" />
          </svg>
        </button>
      )}
      {props.nota !== null && <Rodape obra={obra} numero={props.nota} />}
      {b.nota && (
        <aside className="hoje-se-sabe">
          <b>A análise moderna discorda</b>
          <p>
            <Texto texto={b.nota} san={sanDe(obra, b)} />
          </p>
        </aside>
      )}
      {marca?.nota && !aberto && <p className="anotacao">{marca.nota}</p>}
      {aberto && (
        <Anotar
          marca={marca}
          citacao={`"${textoPuro(obra, b)}" ${obra.autor ? `${obra.autor}, ` : ''}${obra.titulo}, ${props.tituloDaSecao}, página ${b.pagina}.`}
          aoMarcar={props.aoMarcar}
          aoFechar={props.aoAbrir}
        />
      )}
    </div>
  );
}

/** A nota de rodapé, tirada da última seção do livro. */
function Rodape({ obra, numero }: { obra: Obra; numero: number }) {
  const notas = obra.secoes.find((s) => s.id === 'notas');
  const texto = obra.blocos
    .slice(notas?.de, notas?.ate)
    .map((b) => (b.t === 'p' ? textoPuro(obra, b) : ''))
    .join(' ');
  const achada = new RegExp(`\\[${numero}\\] (.*?)(?= \\[\\d+\\]|$)`).exec(texto)?.[1];
  return achada ? (
    <p className="anotacao" role="note">
      Nota {numero}: {achada}
    </p>
  ) : null;
}

function Anotar(props: {
  marca: Marca | undefined;
  citacao: string;
  aoMarcar: (nota: string) => void;
  aoFechar: () => void;
}) {
  const { marca } = props;
  const [nota, setNota] = useState(marca?.nota ?? '');
  const [recado, setRecado] = useState('');
  return (
    <form
      className="anotar"
      onSubmit={(e) => {
        e.preventDefault();
        props.aoMarcar(nota.trim());
        props.aoFechar();
      }}
    >
      <label>
        Sua anotação, se quiser
        <textarea rows={2} value={nota} onChange={(e) => setNota(e.target.value)} />
      </label>
      <div className="atalhos">
        <button className="b forte">{marca ? 'Guardar' : 'Marcar'}</button>
        {marca && (
          <button
            type="button"
            className="b"
            onClick={() => {
              void banco.marcas.delete(idDaMarca(marca.livro, marca.bloco));
              props.aoFechar();
            }}
          >
            Desmarcar
          </button>
        )}
        <button
          type="button"
          className="b"
          onClick={() =>
            void navigator.clipboard.writeText(props.citacao).then(
              () => setRecado('Copiado com a fonte.'),
              () => setRecado('O navegador não deixou copiar.'),
            )
          }
        >
          Copiar com a fonte
        </button>
      </div>
      <p role="status">{recado}</p>
    </form>
  );
}
