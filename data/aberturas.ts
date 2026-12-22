/**
 * Gera packages/content/src/nomes-de-aberturas.json a partir de lichess-org/chess-openings (CC0).
 * Uso: node data/aberturas.ts <pasta com a.tsv a e.tsv>
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chaveDaPosicao } from '../packages/content/src/nomes.ts';
import { Partida } from '../packages/core/src/index.ts';

const EM_PORTUGUES: Record<string, string> = {
  'Sicilian Defense': 'Defesa Siciliana',
  'Ruy Lopez': 'Abertura Espanhola',
  'French Defense': 'Defesa Francesa',
  "Queen's Gambit": 'Gambito da Dama',
  "Queen's Gambit Declined": 'Gambito da Dama recusado',
  "Queen's Gambit Accepted": 'Gambito da Dama aceito',
  'Italian Game': 'Abertura Italiana',
  'English Opening': 'Abertura Inglesa',
  "King's Gambit": 'Gambito do Rei',
  "King's Gambit Accepted": 'Gambito do Rei aceito',
  "King's Gambit Declined": 'Gambito do Rei recusado',
  "King's Indian Defense": 'Defesa Índia do Rei',
  "King's Indian Attack": 'Ataque Índio do Rei',
  "Queen's Indian Defense": 'Defesa Índia da Dama',
  'Indian Defense': 'Defesa Índia',
  'Old Indian Defense': 'Defesa Índia Antiga',
  'East Indian Defense': 'Defesa Índia Oriental',
  'Nimzo-Indian Defense': 'Defesa Nimzo-Índia',
  'Bogo-Indian Defense': 'Defesa Bogo-Índia',
  'Caro-Kann Defense': 'Defesa Caro-Kann',
  "Queen's Pawn Game": 'Abertura do Peão da Dama',
  "Queen's Pawn": 'Abertura do Peão da Dama',
  "King's Pawn Game": 'Abertura do Peão do Rei',
  "King's Pawn Opening": 'Abertura do Peão do Rei',
  "King's Knight Opening": 'Abertura do Cavalo do Rei',
  'Slav Defense': 'Defesa Eslava',
  'Semi-Slav Defense': 'Defesa Semieslava',
  'Semi-Slav Defense Accepted': 'Defesa Semieslava aceita',
  'Dutch Defense': 'Defesa Holandesa',
  'Scotch Game': 'Abertura Escocesa',
  "Petrov's Defense": 'Defesa Petrov',
  'Four Knights Game': 'Abertura dos Quatro Cavalos',
  'Three Knights Opening': 'Abertura dos Três Cavalos',
  'Scandinavian Defense': 'Defesa Escandinava',
  'Vienna Game': 'Abertura Vienense',
  'Vienna Gambit': 'Gambito Vienense',
  "Bishop's Opening": 'Abertura do Bispo',
  'Modern Defense': 'Defesa Moderna',
  'Catalan Opening': 'Abertura Catalã',
  'Polish Opening': 'Abertura Polonesa',
  'Polish Defense': 'Defesa Polonesa',
  'Hungarian Opening': 'Abertura Húngara',
  'Center Game': 'Abertura do Centro',
  'Center Game Accepted': 'Abertura do Centro aceita',
  'Latvian Gambit': 'Gambito Letão',
  'Latvian Gambit Accepted': 'Gambito Letão aceito',
  'Danish Gambit': 'Gambito Dinamarquês',
  'Danish Gambit Accepted': 'Gambito Dinamarquês aceito',
  'Danish Gambit Declined': 'Gambito Dinamarquês recusado',
  'London System': 'Sistema Londres',
  'English Defense': 'Defesa Inglesa',
  'Elephant Gambit': 'Gambito Elefante',
  'Portuguese Opening': 'Abertura Portuguesa',
};
const TIPOS: [RegExp, string][] = [
  [/ Countergambit Accepted$/, 'Contragambito * aceito'],
  [/ Gambit Accepted$/, 'Gambito * aceito'],
  [/ Gambit Declined$/, 'Gambito * recusado'],
  [/ Countergambit$/, 'Contragambito *'],
  [/ Gambit$/, 'Gambito *'],
  [/ Defense$/, 'Defesa *'],
  [/ Opening$/, 'Abertura *'],
  [/ Attack$/, 'Ataque *'],
  [/ System$/, 'Sistema *'],
];
function traduzir(familia: string): string | null {
  const pronto = EM_PORTUGUES[familia];
  if (pronto) return pronto;
  for (const [fim, modelo] of TIPOS) {
    if (fim.test(familia)) {
      return modelo.replace('*', familia.replace(fim, '').replace(/'s$/, ''));
    }
  }
  return null;
}

const pasta = process.argv[2];
if (!pasta) throw new Error('Diga a pasta com os arquivos .tsv');
const nomes: string[] = [];
/** Índice do nome, ou -1 para posição de passagem, conhecida mas sem nome próprio. */
const posicoes: Record<string, number> = {};
const semTraducao = new Set<string>();
for (const letra of 'abcde') {
  const linhas = readFileSync(join(pasta, `${letra}.tsv`), 'utf8')
    .trim()
    .split('\n')
    .slice(1);
  for (const linha of linhas) {
    const [eco = '', nome = '', pgn = ''] = linha.split('\t');
    const familia = nome.split(/[:,]/)[0] as string;
    const traduzido = traduzir(familia);
    if (!traduzido) semTraducao.add(familia);
    let partida = Partida.nova();
    for (const san of pgn
      .replace(/\d+\.+\s*/g, '')
      .trim()
      .split(/\s+/)) {
      partida = partida.jogarSan(san);
      posicoes[chaveDaPosicao(partida.fen)] ??= -1;
    }
    if (!traduzido) continue;
    const completo = `${eco} ${traduzido}`;
    let indice = nomes.indexOf(completo);
    if (indice < 0) indice = nomes.push(completo) - 1;
    posicoes[chaveDaPosicao(partida.fen)] = indice;
  }
}
writeFileSync(
  new URL('../packages/content/src/nomes-de-aberturas.json', import.meta.url),
  `${JSON.stringify({ nomes, posicoes })}\n`,
);
console.log(`${nomes.length} nomes, ${Object.keys(posicoes).length} posições`);
console.log('Sem tradução, só como teoria:', [...semTraducao].join(', '));
