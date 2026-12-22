export type PadraoDeMate = { id: string; nome: string; ideia: string };

/** Cada posição de `mates.tsv` foi conferida contra a ideia do seu padrão em `data/mates.ts`. */
export const PADROES_DE_MATE: readonly PadraoDeMate[] = [
  {
    id: 'ultima-fileira',
    nome: 'Última fileira',
    ideia: 'Torre ou dama entra na última fileira, e o rei não tem para onde subir.',
  },
  { id: 'abafado', nome: 'Abafado', ideia: 'As próprias peças cercam o rei. O cavalo dá o mate.' },
  {
    id: 'setima',
    nome: 'Sétima fileira',
    ideia: 'Duas torres na sétima fileira prendem o rei na borda.',
  },
  {
    id: 'opera',
    nome: 'Ópera',
    ideia: 'A peça encosta no rei na última fileira, com o apoio de um bispo.',
  },
  { id: 'arabe', nome: 'Árabe', ideia: 'Rei no canto. A torre encosta nele e o cavalo a defende.' },
  {
    id: 'canto',
    nome: 'Canto',
    ideia: 'Rei no canto. Uma torre ou dama fecha a saída e o cavalo dá o mate.',
  },
  {
    id: 'anastasia',
    nome: 'Anastásia',
    ideia: 'Rei na borda. O cavalo tira as fugas e a torre ou dama dá xeque pela coluna.',
  },
  {
    id: 'gancho',
    nome: 'Gancho',
    ideia: 'A torre encosta no rei. O cavalo defende a torre, e um peão defende o cavalo.',
  },
  { id: 'pillsbury', nome: 'Pillsbury', ideia: 'A torre dá o xeque e o bispo tira a fuga do rei.' },
  { id: 'morphy', nome: 'Morphy', ideia: 'O bispo dá o xeque e a torre tira a fuga do rei.' },
  { id: 'boden', nome: 'Boden', ideia: 'Dois bispos em diagonais que se cruzam.' },
  {
    id: 'dois-bispos',
    nome: 'Dois bispos',
    ideia: 'Dois bispos em diagonais vizinhas empurram o rei para a borda.',
  },
  {
    id: 'dragonas',
    nome: 'Dragonas',
    ideia: 'As duas casas ao lado do rei estão ocupadas pelas próprias peças.',
  },
  {
    id: 'andorinha',
    nome: 'Cauda de andorinha',
    ideia: 'A dama encosta de frente. As duas casas atrás do rei, na diagonal, estão bloqueadas.',
  },
  {
    id: 'pombo',
    nome: 'Cauda de pombo',
    ideia: 'A dama encosta na diagonal. As peças do rei bloqueiam as fugas que sobram.',
  },
  {
    id: 'caixa',
    nome: 'Caixa',
    ideia: 'A torre encosta no rei com o apoio da dama, e as duas fecham a caixa.',
  },
];
