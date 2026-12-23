/** Lista os parágrafos do livro para a tradução, com os lances já em algébrica. */
import { readFileSync } from 'node:fs';
import type { Arvore, Bloco } from './montar.ts';
const { arvores, blocos } = JSON.parse(readFileSync('data/baixados/previa.json', 'utf8')) as {
  arvores: Arvore[];
  blocos: Bloco[];
};
const [de = 3, ate = 246] = process.argv.slice(2).map(Number);
let n = -1;
let lances = '';
for (const b of blocos) {
  if (b.t === 'p' || b.t === 'titulo') n++;
  if (b.pagina < de || b.pagina > ate) continue;
  const nos = arvores[b.arvore ?? -1]?.nos ?? [];
  if (b.t === 'diagrama') lances += ` [D${b.numero} ${b.fen.split(' ').slice(0, 2).join(' ')}]`;
  else {
    const texto = b.texto.replace(/\[\[(\d+|~)\|([^\]]*)\]\]/g, (_, k: string, original: string) =>
      k === '~' ? `§?${original.replace(/ /g, '')}` : `§${nos[Number(k)]?.san}`,
    );
    if (b.t === 'lances') lances += ` ${texto}`;
    else {
      if (lances) console.log(`   ${lances.replace(/§/g, '').trim()}`);
      lances = '';
      console.log(`#${n} ${texto}`);
    }
  }
}
if (lances) console.log(`   ${lances.trim()}`);
