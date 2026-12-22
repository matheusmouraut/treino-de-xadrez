export type PadraoDeMate = { id: string; nome: string; ideia: string; quando: string };

/** Cada posição de `mates.tsv` foi conferida contra a ideia do seu padrão em `data/mates.ts`. */
export const PADROES_DE_MATE: readonly PadraoDeMate[] = [
  {
    id: 'ultima-fileira',
    nome: 'Última fileira',
    ideia: 'Torre ou dama entra na última fileira, e o rei não tem para onde subir.',
    quando: 'O rei está atrás dos próprios peões e a última fileira tem pouca defesa.',
  },
  {
    id: 'abafado',
    nome: 'Abafado',
    ideia: 'As próprias peças cercam o rei. O cavalo dá o mate.',
    quando: 'O rei está no canto, com torre e peões colados nele, e seu cavalo chega perto.',
  },
  {
    id: 'setima',
    nome: 'Sétima fileira',
    ideia: 'Duas torres na sétima fileira prendem o rei na borda.',
    quando: 'Suas torres entraram na sétima fileira e o rei está na oitava.',
  },
  {
    id: 'opera',
    nome: 'Ópera',
    ideia: 'A peça encosta no rei na última fileira, com o apoio de um bispo.',
    quando: 'O rei ficou no centro e uma linha se abriu até a última fileira.',
  },
  {
    id: 'arabe',
    nome: 'Árabe',
    ideia: 'Rei no canto. A torre encosta nele e o cavalo a defende.',
    quando: 'O rei está no canto, e você tem torre e cavalo por perto.',
  },
  {
    id: 'canto',
    nome: 'Canto',
    ideia: 'Rei no canto. Uma torre ou dama fecha a saída e o cavalo dá o mate.',
    quando: 'O rei está no canto e a coluna ao lado dele é sua.',
  },
  {
    id: 'anastasia',
    nome: 'Anastásia',
    ideia: 'Rei na borda. O cavalo tira as fugas e a torre ou dama dá xeque pela coluna.',
    quando: 'O rei está na borda, e o cavalo pode tirar as casas ao lado.',
  },
  {
    id: 'gancho',
    nome: 'Gancho',
    ideia: 'A torre encosta no rei. O cavalo defende a torre, e um peão defende o cavalo.',
    quando: 'Torre, cavalo e peão trabalham perto do rei, cada um defendendo o outro.',
  },
  {
    id: 'pillsbury',
    nome: 'Pillsbury',
    ideia: 'A torre dá o xeque e o bispo tira a fuga do rei.',
    quando: 'O peão na frente do rei sumiu e seu bispo olha para o canto.',
  },
  {
    id: 'morphy',
    nome: 'Morphy',
    ideia: 'O bispo dá o xeque e a torre tira a fuga do rei.',
    quando: 'Sua torre domina a coluna ao lado do rei e o bispo tem uma diagonal até ele.',
  },
  {
    id: 'boden',
    nome: 'Boden',
    ideia: 'Dois bispos em diagonais que se cruzam.',
    quando: 'O rei rocou para o lado da dama ou ficou no centro, com peças próprias em volta.',
  },
  {
    id: 'dois-bispos',
    nome: 'Dois bispos',
    ideia: 'Dois bispos em diagonais vizinhas empurram o rei para a borda.',
    quando: 'O rei está preso na borda e seus dois bispos têm diagonais livres.',
  },
  {
    id: 'dragonas',
    nome: 'Dragonas',
    ideia: 'As duas casas ao lado do rei estão ocupadas pelas próprias peças.',
    quando: 'O rei tem peças próprias dos dois lados, e só falta tirar as casas da frente.',
  },
  {
    id: 'andorinha',
    nome: 'Cauda de andorinha',
    ideia: 'A dama encosta de frente. As duas casas atrás do rei, na diagonal, estão bloqueadas.',
    quando: 'A dama pode encostar de frente, com apoio, e o rei tem peças atrás.',
  },
  {
    id: 'pombo',
    nome: 'Cauda de pombo',
    ideia: 'A dama encosta na diagonal. As peças do rei bloqueiam as fugas que sobram.',
    quando: 'A dama pode encostar na diagonal, com apoio, e o rei tem peças em volta.',
  },
  {
    id: 'caixa',
    nome: 'Caixa',
    ideia: 'A torre encosta no rei com o apoio da dama, e as duas fecham a caixa.',
    quando: 'Torre e dama trabalham juntas perto de um rei com pouco espaço.',
  },
];
