import type { Chess } from 'chessops/chess';
import { comVezDe, ganhoEm, lerUci, pecasSoltas, saldo } from './fatos.ts';
import type { Cor, Partida } from './partida.ts';
import { makeSquare } from 'chessops/util';

/** Avaliação do motor, sempre vista por quem tem a vez. */
export type Nota = { cp: number } | { mate: number };
export type LinhaDoMotor = { nota: Nota; lances: string[] };
/** As melhores linhas de uma posição, da melhor para a pior. Vazia quando a partida acabou. */
export type Avaliacao = LinhaDoMotor[];

/** Chance de vitória de quem tem a vez, de 0 a 100. Fórmula pública do Lichess. */
export function chance(nota: Nota): number {
  if ('mate' in nota) return nota.mate > 0 ? 100 : 0;
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * nota.cp)) - 1);
}

export type Classe =
  | 'genial'
  | 'unico'
  | 'melhor'
  | 'excelente'
  | 'bom'
  | 'teoria'
  | 'impreciso'
  | 'chance-perdida'
  | 'erro'
  | 'grave';

export type LanceAnalisado = {
  uci: string;
  cor: Cor;
  classe: Classe;
  /** Pontos de chance perdidos, de 0 a 100. */
  perda: number;
  /** Chance de vitória de quem jogou, antes e depois. */
  antes: number;
  depois: number;
};

/** A chance de quem tem a vez em cada posição da partida. */
function chances(partida: Partida, avaliacoes: readonly Avaliacao[]): number[] {
  return partida.posicoes.map((posicao, i) => {
    if (posicao.isCheckmate()) return 0;
    const melhor = avaliacoes[i]?.[0];
    return posicao.isStalemate() || !melhor ? 50 : chance(melhor.nota);
  });
}

function porPerda(perda: number, ehMelhor: boolean): Classe {
  if (ehMelhor) return 'melhor';
  if (perda <= 2) return 'excelente';
  if (perda <= 5) return 'bom';
  if (perda <= 10) return 'impreciso';
  return perda <= 20 ? 'erro' : 'grave';
}

/** Entrega material que o adversário pode tomar, e que ele não podia tomar antes. */
function sacrifica(antes: Chess, depois: Chess, para: number): boolean {
  const cor = antes.turn;
  const tomou = saldo(depois, cor) - saldo(antes, cor);
  const jaSoltas = new Set(pecasSoltas(antes, cor).map((p) => p.casa));
  const naCasa = ganhoEm(depois, para);
  if (naCasa - tomou >= 2) return true;
  return pecasSoltas(depois, cor).some(
    (p) => p.casa !== makeSquare(para) && !jaSoltas.has(p.casa) && tomou < 2,
  );
}

/** O lance toma na casa em que o adversário acabou de tomar. */
export function ehRetomada(partida: Partida, indice: number): boolean {
  const [anterior, feito] = [partida.lances[indice - 1], partida.lances[indice]];
  return (
    !!anterior?.captura && !!feito?.captura && anterior.uci.slice(2, 4) === feito.uci.slice(2, 4)
  );
}

/** Classifica todos os lances. `naTeoria` diz até qual lance a partida seguiu o livro. */
export function analisarPartida(
  partida: Partida,
  avaliacoes: readonly Avaliacao[],
  naTeoria = 0,
): LanceAnalisado[] {
  const c = chances(partida, avaliacoes);
  const lances: LanceAnalisado[] = [];
  partida.lances.forEach((feito, i) => {
    const linhas = avaliacoes[i] ?? [];
    const antes = c[i] as number;
    const depois = 100 - (c[i + 1] as number);
    const ehMelhor = linhas[0]?.lances[0] === feito.uci;
    const perda = ehMelhor ? 0 : Math.max(0, antes - depois);
    let classe = porPerda(perda, ehMelhor);
    if (i < naTeoria && perda <= 10) classe = 'teoria';
    else if (perda <= 2) {
      const posicao = partida.posicoes[i] as Chess;
      const seguinte = partida.posicoes[i + 1] as Chess;
      const para = lerUci(posicao, feito.uci).to;
      const segunda = linhas[1] ? chance(linhas[1].nota) : null;
      if (antes < 85 && depois >= 45 && sacrifica(posicao, seguinte, para)) classe = 'genial';
      else if (
        ehMelhor &&
        segunda !== null &&
        antes - segunda >= 15 &&
        antes >= 40 &&
        !ehRetomada(partida, i)
      ) {
        classe = 'unico';
      }
    } else if (perda > 10 && (lances[i - 1]?.perda ?? 0) > 10) {
      // Devolveu o que o adversário tinha dado, sem ficar pior do que estava antes do erro dele.
      if (depois >= 95 - (c[i - 1] as number)) classe = 'chance-perdida';
    }
    lances.push({ uci: feito.uci, cor: feito.cor, classe, perda, antes, depois });
  });
  return lances;
}

const media = (v: readonly number[]) => v.reduce((a, b) => a + b, 0) / v.length;

/** Precisão pela fórmula pública do Lichess (https://lichess.org/page/accuracy). */
export function precisao(lances: readonly LanceAnalisado[], cor: Cor): number | null {
  const doLado = lances.filter((l) => l.cor === cor);
  if (!doLado.length) return null;
  const por = ({ perda }: LanceAnalisado) =>
    Math.min(100, Math.max(0, 103.1668 * Math.exp(-0.04354 * perda) - 3.1669));
  // Lance em trecho instável pesa mais do que lance em posição parada.
  const brancas = lances.map((l) => (l.cor === 'white' ? l.depois : 100 - l.depois));
  const janela = Math.min(8, Math.max(2, Math.floor(lances.length / 10)));
  const pesos = lances.map((_, i) => {
    const trecho = brancas.slice(Math.max(0, i + 1 - janela), i + 1);
    const m = media(trecho);
    return Math.min(12, Math.max(0.5, Math.sqrt(media(trecho.map((x) => (x - m) ** 2)))));
  });
  let soma = 0;
  let total = 0;
  lances.forEach((l, i) => {
    if (l.cor !== cor) return;
    const peso = pesos[i] as number;
    soma += por(l) * peso;
    total += peso;
  });
  const harmonica = doLado.length / doLado.reduce((s, l) => s + 1 / Math.max(1, por(l)), 0);
  return (soma / total + harmonica) / 2;
}

/** Índices dos lances que mais custaram a `cor`, no máximo cinco, na ordem da partida. */
export function momentosDecisivos(lances: readonly LanceAnalisado[], cor: Cor): number[] {
  return (
    lances
      .map((l, i) => ({ ...l, i }))
      // Perder chance quando tudo já estava decidido não ensina nada.
      .filter((l) => l.cor === cor && l.perda > 10 && l.antes >= 15 && l.depois <= 90)
      .sort((a, b) => b.perda - a.perda)
      .slice(0, 5)
      .map((l) => l.i)
      .sort((a, b) => a - b)
  );
}

/** Peças de `cor` sob ataque e que se perdem se nada for feito. */
export function ameacadas(posicao: Chess, cor: Cor) {
  return comVezDe(posicao, cor === 'white' ? 'black' : 'white') ? pecasSoltas(posicao, cor) : [];
}
