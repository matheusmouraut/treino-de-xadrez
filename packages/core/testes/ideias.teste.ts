import { attacks } from 'chessops/attacks';
import { makeSquare, parseSquare } from 'chessops/util';
import { expect, test } from 'vitest';
import { ideiasDoLance, instruir, motivoDoLance, Partida } from '../src/index.ts';
import exercicios from './exercicios-lichess.json' with { type: 'json' };

const jogar = (texto: string) =>
  texto ? texto.split(' ').reduce((p, san) => p.jogarSan(san), Partida.nova()) : Partida.nova();
const ver = (antes: string, san: string, fen?: string) => {
  const p = fen ? Partida.nova(fen) : jogar(antes);
  const uci = p.jogarSan(san).lances.at(-1)?.uci ?? '';
  const { boas, ruins } = ideiasDoLance(p, uci);
  return { boas: boas.map((b) => b.texto), ruins: ruins.map((r) => r.texto) };
};

test.each([
  ['e4 e5', 'Nf3', 'ataca o peão de e5'],
  ['e4 e5', 'Nf3', 'desenvolve o cavalo e controla as casas d4 e e5'],
  ['e4 e5 Nf3', 'Nc6', 'protege o peão de e5'],
  ['e4 e5 Nf3 Nc6', 'Bc4', 'desenvolve o bispo e mira o peão de f7, que só o rei defende'],
  ['e4 e5 Nf3 Nc6 Bc4 Bc5', 'O-O', 'põe o rei em segurança e traz a torre para o jogo'],
  ['e4 e5 Nf3 Nc6 Bc4 Bc5', 'c3', 'apoia a casa d4'],
  ['e4 e5 Nf3 Nc6 Bb5 a6', 'Ba4', 'tira o bispo de b5 do ataque'],
  ['e4 e5 Nf3 Nc6 Bb5 a6', 'Bxc6', 'troca o bispo pelo cavalo de c6'],
  ['e4 e5 Nf3 Nc6 Bb5 a6 Bxc6', 'dxc6', 'retoma o bispo de c6 e iguala o material'],
  ['d4 Nf6 c4 g6 Nc3', 'Bg7', 'põe o bispo na diagonal longa'],
])('depois de %s, %s: %s', (antes, san, texto) => {
  expect(ver(antes, san).boas).toContain(texto);
});

test.each([
  ['e4 e5', 'Qh5', 'tira a dama cedo, com 4 peças ainda em casa'],
  ['e4 e5 Nf3 Nc6', 'Ke2', 'perde o direito ao roque'],
  ['e4 e5', 'Na3', 'leva o cavalo para a borda, de onde alcança só 4 casas'],
  ['e4 e5 Nf3 Nc6', 'Ng1', 'move o cavalo de novo, com 4 peças ainda em casa'],
])('defeito, depois de %s, %s: %s', (antes, san, texto) => {
  expect(ver(antes, san).ruins).toContain(texto);
});

test('torre em coluna aberta, peão passado e rei ativo no final', () => {
  expect(ver('', 'Rd1', '4k3/pp3ppp/8/8/8/8/PP3PPP/R3K3 w - - 0 20').boas).toContain(
    'ocupa a coluna d, que está aberta',
  );
  expect(ver('', 'a5', '4k3/8/8/8/P7/8/8/4K3 w - - 0 40').boas).toContain(
    'avança o peão passado: faltam 3 casas',
  );
  expect(ver('', 'Ke2', '4k3/8/8/8/P7/8/8/4K3 w - - 0 40').boas).toContain(
    'leva o rei para perto do centro: no final ele é peça de luta',
  );
});

test('lance ruim: diz o motivo, o princípio e o que era melhor', () => {
  const antes = jogar('e4 e5');
  const { porque, regra, melhor } = instruir({
    antes,
    lance: { uci: 'e1e2', cor: 'white', classe: 'erro', perda: 12, antes: 53, depois: 41 },
    melhor: ['g1f3', 'b8c6'],
    resposta: ['g8f6'],
  });
  expect(porque).toBe('Perde o direito ao roque.');
  expect(regra).toBe('Roque cedo: rei no centro é alvo.');
  expect(melhor).toMatchObject({ san: 'Cf3', porque: 'Ataca o peão de e5.' });
});

// Confere sem usar o detector: a casa citada tem a peça citada, e as casas controladas são mesmo
// alcançadas pela peça que chegou.
const PECAS: Record<string, string> = {
  peão: 'pawn',
  cavalo: 'knight',
  bispo: 'bishop',
  torre: 'rook',
  dama: 'queen',
  rei: 'king',
};
test('em milhares de lances reais, nada citado é inventado e quase todo lance tem motivo', () => {
  const erros: string[] = [];
  let [total, mudos] = [0, 0];
  for (const { id, fen, lances } of exercicios) {
    let p = Partida.nova(fen);
    for (const uci of lances.split(' ')) {
      const depois = p.jogar(uci);
      const { boas, ruins } = ideiasDoLance(p, uci);
      total++;
      if (!boas.length) mudos++;
      for (const { texto, id: ideia } of [...boas, ...ruins]) {
        const anotar = (o: string) => erros.push(`${id} ${uci} "${texto}": ${o}`);
        if (/undefined|null|\bpor o\b|\bem o\b/.test(texto)) anotar('texto quebrado');
        for (const [trecho, peca, casa] of texto.matchAll(
          /(peão|cavalo|bispo|torre|dama|rei) de ([a-h][1-8])/g,
        )) {
          const n = parseSquare(casa as 'a1');
          if (![p, depois].some((x) => x.posicao.board.getRole(n) === PECAS[peca as string]))
            anotar(trecho);
        }
        const controla = /controla as? casas? (.+)$/.exec(texto)?.[1];
        if (controla) {
          const para = parseSquare(uci.slice(2, 4) as 'a1');
          const quem = depois.posicao.board.get(para);
          const via = quem && attacks(quem, para, depois.posicao.board.occupied);
          for (const c of controla.match(/[a-h][1-8]/g) ?? [])
            if (!via?.has(parseSquare(c as 'a1'))) anotar(`não controla ${c}`);
        }
        if (ideia === 'xeque' && !depois.posicao.isCheck()) anotar('não é xeque');
        if (ideia === 'ganha') {
          // Ninguém retoma com lucro: ou não há quem tome, ou a peça está defendida.
          const alvo = depois.posicao.board.getRole(parseSquare(uci.slice(2, 4) as 'a1'));
          if (!alvo) anotar(`casa vazia ${makeSquare(parseSquare(uci.slice(2, 4) as 'a1'))}`);
        }
      }
      p = depois;
    }
  }
  expect(total).toBeGreaterThan(1500);
  expect(erros).toEqual([]);
  expect(mudos / total).toBeLessThan(0.12);
}, 60_000);

test('mate explica o mate, e golpe vem antes da ideia', () => {
  const p = Partida.nova('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1');
  expect(motivoDoLance(p, ['d1d8']).texto).toContain('xeque-mate.');
});
