import { type ReactNode } from 'react';
import { usePreferencias } from '../dados/preferencias.ts';
import { escreverLance } from '../jogo/Lances.tsx';

/** Pedaços do texto: `[[12]]` é um lance da árvore, `[[~|Nf3]]` só mostra, `*` é itálico. */
const PARTES = /(\[\[(?:\d+|~)(?:\|[^\]]*)?\]\]|\*|\^\d+\^)/;
const MARCA = /^\[\[(\d+|~)(?:\|([^\]]*))?\]\]$/;

export function Texto(props: {
  texto: string;
  /** Lance em notação internacional, pelo número do nó. */
  san: (no: number) => string;
  /** Qual lance do parágrafo está no tabuleiro, contando só os que têm posição. */
  atual?: number | undefined;
  /** Sem ele, os lances são só texto. */
  aoVer?: (qual: number) => void;
  /** Abre a nota de rodapé. */
  aoNota?: (numero: number) => void;
}) {
  const { figuras } = usePreferencias();
  const saida: ReactNode[] = [];
  let italico = false;
  let qual = 0;
  props.texto.split(PARTES).forEach((parte, i) => {
    if (!parte) return;
    if (parte === '*') {
      italico = !italico;
      return;
    }
    let pedaco: ReactNode = parte;
    const marca = MARCA.exec(parte);
    const nota = /^\^(\d+)\^$/.exec(parte);
    if (marca) {
      const [, no = '', impresso] = marca;
      // O original traz o lance como foi impresso, em notação antiga.
      const lance =
        impresso !== undefined && !/^[KQRBNO]?[a-h1-8xO=+#-]*$/.test(impresso)
          ? impresso
          : escreverLance(impresso ?? props.san(Number(no)), figuras);
      if (no === '~' || !props.aoVer) pedaco = <b key={i}>{lance}</b>;
      else {
        const este = qual++;
        const { aoVer } = props;
        pedaco = (
          <button
            key={i}
            type="button"
            className="lance-no-texto"
            aria-current={este === props.atual ? 'true' : undefined}
            onClick={() => aoVer(este)}
          >
            {lance}
          </button>
        );
      }
    } else if (nota) {
      const numero = Number(nota[1]);
      pedaco = props.aoNota ? (
        <button
          key={i}
          type="button"
          className="chamada-de-nota"
          aria-label={`Nota ${numero}`}
          onClick={() => props.aoNota?.(numero)}
        >
          {numero}
        </button>
      ) : null;
    }
    saida.push(italico ? <em key={i}>{pedaco}</em> : pedaco);
  });
  return saida;
}
