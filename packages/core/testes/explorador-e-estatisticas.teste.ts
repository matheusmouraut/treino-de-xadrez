import { expect, test } from 'vitest';
import {
  analisarPartida,
  aproveitamento,
  calcularEstatisticas,
  chaveDoExplorador,
  type JogoLido,
  lerParaAnalisar,
  montarExplorador,
  Partida,
} from '../src/index.ts';

const jogar = (texto: string) =>
  texto.split(' ').reduce((p, san) => p.jogarSan(san), Partida.nova());

test('o explorador junta ordens diferentes e conta pelo lado da pessoa', () => {
  const indice = montarExplorador([
    { id: 'a', cor: 'white', lances: jogar('d4 d5 c4 e6 Nc3').ucis, resultado: '1-0' },
    { id: 'b', cor: 'black', lances: jogar('c4 e6 d4 d5 Nf3').ucis, resultado: '1-0' },
  ]);
  const daqui = indice.get(chaveDoExplorador(jogar('d4 d5 c4 e6').fen));
  expect(daqui?.map((c) => [c.uci, c.vitorias, c.derrotas, c.ultima])).toEqual([
    ['b1c3', 1, 0, 'a'],
    ['g1f3', 0, 1, 'b'],
  ]);
});

test('repetir a posição na mesma partida conta uma vez', () => {
  const lances = jogar('Nf3 Nf6 Ng1 Ng8 Nf3 Nf6').ucis;
  const indice = montarExplorador([{ id: 'a', cor: 'white', lances, resultado: '1/2-1/2' }]);
  expect(indice.get(chaveDoExplorador(Partida.nova().fen))?.[0]?.vezes).toBe(1);
});

test.each([
  ['1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 *', 'e4 e5 Nf3 Nc6 Bb5 a6'],
  ['1.e4 e5 2.Cf3 Cc6 3.Bb5 a6 4.0-0', 'e4 e5 Nf3 Nc6 Bb5 a6 O-O'],
  [
    '[Event "x"]\n[White "Fulano (sub 10)"]\n\n1. d4 {bom (mesmo)} d5 (1... Nf6 2. c4 (2. Bg5) e6) 2. c4! $1 1-0',
    'd4 d5 c4',
  ],
])('lê lances colados: %s', (texto, esperado) => {
  expect(lerParaAnalisar(texto)?.ucis).toEqual(jogar(esperado).ucis);
});

test('lê FEN completa ou curta, e recusa o que não é xadrez', () => {
  const fen = '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1';
  expect(lerParaAnalisar(fen)?.fen).toBe(fen);
  expect(lerParaAnalisar('4k3/8/8/8/8/8/4P3/4K3')?.fen).toBe(fen);
  for (const ruim of ['', 'bom dia', '1. e5 e4', '8/8/8/8/8/8/8/8 w - - 0 1']) {
    expect(lerParaAnalisar(ruim), ruim).toBeNull();
  }
});

test('estatísticas: placar, fases, peça que mais erra e vantagem perdida', () => {
  const partida = jogar('e4 e5 Qh5 Nc6 Qxe5+ Nxe5');
  // Nota sempre de quem tem a vez. A dama entregue derruba a chance.
  const cps = [30, -30, 30, 0, 300, 900, -900];
  const analise = analisarPartida(
    partida,
    cps.map((cp) => [{ nota: { cp }, lances: ['a2a3'] }]),
    0,
  );
  const jogo: JogoLido = {
    id: 'x',
    cor: 'white',
    quando: new Date(2026, 0, 1, 20).getTime(),
    fim: { resultado: '0-1', motivo: 'desistência' },
    partida,
    abertura: 'Abertura do Peão do Rei: Ataque Wayward',
    analise,
  };
  const e = calcularEstatisticas([
    jogo,
    { ...jogo, id: 'y', cor: 'black', analise: null },
    { ...jogo, id: 'z', fim: { resultado: '1/2-1/2', motivo: 'acordo' }, analise: null },
  ]);
  expect(e.total).toEqual({ vitorias: 1, empates: 1, derrotas: 1 });
  expect(aproveitamento(e.total)).toBe(50);
  expect(e.porHora).toHaveLength(1);
  expect(e.porHora[0]?.nome).toBe('Noite');
  expect(e.porAbertura.map((a) => [a.nome, a.cor])).toEqual([
    ['Abertura do Peão do Rei', 'white'],
    ['Abertura do Peão do Rei', 'black'],
  ]);
  expect(e.analisadas).toBe(1);
  expect(e.porPeca[0]?.peca).toBe('queen');
  expect(e.vantagem.venceu).toBe(0);
  expect(e.derrotasPor).toEqual([{ motivo: 'desistência', vezes: 1 }]);
});
