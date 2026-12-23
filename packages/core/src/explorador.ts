import { type Cor, lerLance, Partida, pontos, type Resultado } from './partida.ts';

export type PartidaContada = {
  id: string;
  cor: Cor;
  lances: readonly string[];
  resultado: Resultado;
};
/** O que aconteceu depois de um lance, visto por quem é dono das partidas. */
export type Continuacao = {
  uci: string;
  vezes: number;
  vitorias: number;
  empates: number;
  derrotas: number;
  /** A partida mais recente, para abrir. */
  ultima: string;
};
export type Explorador = Map<string, Continuacao[]>;

/** Peças, vez, roques e en passant. A ordem dos lances não importa. */
export const chaveDoExplorador = (fen: string) => fen.split(' ').slice(0, 4).join(' ');

/** Índice por posição. As partidas vêm da mais nova para a mais velha. */
export function montarExplorador(partidas: readonly PartidaContada[], meiosLances = 40) {
  const indice = new Map<string, Map<string, Continuacao>>();
  for (const { id, cor, lances, resultado } of partidas) {
    const partida = Partida.deLances(lances.slice(0, meiosLances));
    const p = pontos(resultado, cor);
    const vistas = new Set<string>();
    partida.ucis.forEach((uci, i) => {
      const chave = chaveDoExplorador(partida.fenEm(i));
      // Repetir a posição na mesma partida não conta duas vezes.
      if (vistas.has(chave + uci)) return;
      vistas.add(chave + uci);
      const daqui = indice.get(chave) ?? new Map<string, Continuacao>();
      const c = daqui.get(uci) ?? {
        uci,
        vezes: 0,
        vitorias: 0,
        empates: 0,
        derrotas: 0,
        ultima: id,
      };
      daqui.set(uci, {
        ...c,
        vezes: c.vezes + 1,
        vitorias: c.vitorias + Number(p === 1),
        empates: c.empates + Number(p === 0.5),
        derrotas: c.derrotas + Number(p === 0),
      });
      indice.set(chave, daqui);
    });
  }
  const pronto: Explorador = new Map();
  for (const [chave, m] of indice) {
    pronto.set(
      chave,
      [...m.values()].sort((a, b) => b.vezes - a.vezes),
    );
  }
  return pronto;
}

const RUIDO = /^(?:\d+\.*|\.+|1-0|0-1|1\/2-1\/2|\*|\$\d+)$/;

/**
 * Lê o que a pessoa colou: uma FEN, um PGN ou só os lances, em português ou em inglês. Variantes e
 * comentários são ignorados. Devolve nulo quando não dá para montar a posição.
 */
export function lerParaAnalisar(texto: string): Partida | null {
  const limpo = texto.trim();
  if (!limpo) return null;
  try {
    if (/^[1-8pnbrqkPNBRQK]+(?:\/[1-8pnbrqkPNBRQK]+){7}(?:\s|$)/.test(limpo)) {
      const [pecas, vez = 'w', roques = '-', passagem = '-', meios = '0', cheios = '1'] =
        limpo.split(/\s+/);
      return Partida.nova([pecas, vez, roques, passagem, meios, cheios].join(' '));
    }
    const fen = /\[FEN\s+"([^"]+)"\]/i.exec(limpo)?.[1];
    let corpo = limpo.replace(/^\s*\[[^\]]*\]\s*$/gm, ' ').replace(/\{[^}]*\}|;[^\n]*/g, ' ');
    // Variantes podem ter outras dentro: tira de dentro para fora.
    while (/\([^()]*\)/.test(corpo)) corpo = corpo.replace(/\([^()]*\)/g, ' ');
    const lances = corpo
      .replace(/\d+\.(?:\.\.)?/g, ' ')
      .split(/\s+/)
      .map((l) => l.replace(/[!?]+$/, ''))
      .filter((l) => l && !RUIDO.test(l));
    if (!lances.length && !fen) return null;
    // "R" e "B" existem nas duas línguas. O texto inteiro decide: tenta uma, depois a outra.
    for (const ler of [
      (p: Partida, l: string) => p.jogarSan(l.replace(/0/g, 'O')),
      (p: Partida, l: string) => p.jogar(lerLance(p.posicao, l) ?? ''),
    ]) {
      try {
        return lances.reduce(ler, Partida.nova(fen));
      } catch {
        // Tenta a outra língua.
      }
    }
    return null;
  } catch {
    return null;
  }
}
