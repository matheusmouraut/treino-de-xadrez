/**
 * Glicko-2, de Mark Glickman (http://www.glicko.net/glicko/glicko2.pdf). Atualiza a cada partida.
 * Serve só para escolher adversário: não mede o que a pessoa sabe.
 */
export type Forca = { rating: number; desvio: number; volatilidade: number; partidas: number };

const ESCALA = 173.7178;
const TAU = 0.5;
export const DESVIO_INICIAL = 350;

export const forcaInicial = (rating: number, desvio = DESVIO_INICIAL): Forca => ({
  rating,
  desvio,
  volatilidade: 0.06,
  partidas: 0,
});

type Adversario = { rating: number; desvio: number; pontos: number };

export function atualizarForca(forca: Forca, adversarios: readonly Adversario[]): Forca {
  if (adversarios.length === 0) return forca;
  const mu = (forca.rating - 1500) / ESCALA;
  const phi = forca.desvio / ESCALA;
  let inversoV = 0;
  let soma = 0;
  for (const adversario of adversarios) {
    const phiJ = adversario.desvio / ESCALA;
    const g = 1 / Math.sqrt(1 + (3 * phiJ ** 2) / Math.PI ** 2);
    const e = 1 / (1 + Math.exp(-g * (mu - (adversario.rating - 1500) / ESCALA)));
    inversoV += g ** 2 * e * (1 - e);
    soma += g * (adversario.pontos - e);
  }
  const v = 1 / inversoV;
  const delta = v * soma;
  const a = Math.log(forca.volatilidade ** 2);
  const f = (x: number) => {
    const ex = Math.exp(x);
    const d = phi ** 2 + v + ex;
    return (ex * (delta ** 2 - d)) / (2 * d ** 2) - (x - a) / TAU ** 2;
  };
  let A = a;
  let B: number;
  if (delta ** 2 > phi ** 2 + v) B = Math.log(delta ** 2 - phi ** 2 - v);
  else {
    let k = 1;
    while (f(a - k * TAU) < 0) k++;
    B = a - k * TAU;
  }
  let fA = f(A);
  let fB = f(B);
  while (Math.abs(B - A) > 1e-6) {
    const C = A + ((A - B) * fA) / (fB - fA);
    const fC = f(C);
    if (fC * fB <= 0) {
      A = B;
      fA = fB;
    } else fA /= 2;
    B = C;
    fB = fC;
  }
  const volatilidade = Math.exp(A / 2);
  const phiNovo = 1 / Math.sqrt(1 / (phi ** 2 + volatilidade ** 2) + inversoV);
  return {
    rating: mu * ESCALA + 1500 + phiNovo ** 2 * soma * ESCALA,
    desvio: Math.min(DESVIO_INICIAL, phiNovo * ESCALA),
    volatilidade,
    partidas: forca.partidas + adversarios.length,
  };
}
