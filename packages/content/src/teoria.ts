import type { Cor } from '@xadrez/core';

/**
 * Aulas de teoria. Textos e posições próprios. Um passo troca a posição (`fen`), joga um lance
 * (`lance`) ou continua onde estava. Os testes conferem peças e casas citadas, e o Stockfish
 * confere as respostas aceitas.
 */
export type PassoDeTeoria = {
  texto: string;
  fen?: string;
  /** Em SAN, a partir da posição do passo anterior. */
  lance?: string;
  /** Casas em destaque. */
  marcas?: string;
  /** Destaca tudo o que a peça desta casa alcança. */
  alcance?: string;
  /** Setas em UCI. */
  setas?: string;
};
export type PerguntaDeTeoria = {
  texto: string;
  fen?: string;
  aceita: string[];
  /** Dito quando o lance não serve. Orienta sem entregar. */
  dica: string;
  certo: string;
};
export type AulaDeTeoria = {
  id: string;
  grupo: (typeof GRUPOS_DE_TEORIA)[number];
  nome: string;
  resumo: string;
  cor: Cor;
  passos: PassoDeTeoria[];
  pergunta: PerguntaDeTeoria;
  guardar: string[];
};
export const GRUPOS_DE_TEORIA = [
  'Base',
  'Começo da partida',
  'Peças',
  'Peões',
  'Decisões',
] as const;

export const TEORIA: AulaDeTeoria[] = [
  {
    id: 'valor-das-pecas',
    grupo: 'Base',
    nome: 'Quanto vale cada peça',
    resumo: 'O peão é a medida. O resto vale pelo que alcança.',
    cor: 'white',
    passos: [
      {
        fen: '4k3/8/8/8/3N4/8/8/4K3 w - - 0 1',
        alcance: 'd4',
        texto:
          'O peão vale 1 e serve de medida. O cavalo de d4 alcança oito casas. Um cavalo vale 3 peões.',
      },
      {
        fen: '4k3/8/8/8/8/8/8/N3K3 w - - 0 1',
        alcance: 'a1',
        texto:
          'No canto, o mesmo cavalo alcança só duas casas. O número 3 é uma média: a casa muda o valor.',
      },
      {
        fen: '4k3/8/8/8/3B4/8/8/4K3 w - - 0 1',
        alcance: 'd4',
        texto: 'O bispo alcança treze casas daqui, sempre da mesma cor. Também vale 3.',
      },
      {
        fen: '4k3/8/8/8/3R4/8/8/4K3 w - - 0 1',
        alcance: 'd4',
        texto: 'A torre alcança catorze casas e chega às duas cores. Vale 5.',
      },
      {
        fen: '4k3/8/8/8/3Q4/8/8/4K3 w - - 0 1',
        alcance: 'd4',
        texto:
          'A dama soma torre e bispo: 27 casas. Vale 9. O rei não tem preço, porque não se troca.',
      },
    ],
    pergunta: {
      fen: '6k1/pppp3r/2n5/8/4B3/8/PPP5/2KR4 w - - 0 1',
      texto:
        'O bispo de e4 pode tomar a torre ou o cavalo. Os dois estão defendidos. Qual captura rende mais?',
      aceita: ['Bxh7+'],
      dica: 'Compare o que você entrega com o que recebe. O bispo vale 3.',
      certo:
        'Você entrega 3 e recebe 5. Trocar bispo ou cavalo por torre chama-se ganhar a qualidade.',
    },
    guardar: [
      'Peão 1, cavalo 3, bispo 3, torre 5, dama 9.',
      'Antes de trocar, compare o que sai com o que entra.',
      'Peça no centro costuma valer mais do que peça na borda.',
    ],
  },
  {
    id: 'contar',
    grupo: 'Base',
    nome: 'Contar ataque e defesa',
    resumo: 'Antes de tomar, conte quem ataca e quem defende.',
    cor: 'white',
    passos: [
      {
        fen: 'r4rk1/pp3ppp/5n2/3p4/8/1BN5/PP3PPP/3R1RK1 w - - 0 1',
        marcas: 'd5',
        texto: 'Dá para tomar o peão de d5? Não calcule ainda. Conte.',
      },
      {
        setas: 'c3d5 b3d5 d1d5',
        texto: 'Atacam: o cavalo de c3, o bispo de b3 e a torre de d1. São três.',
      },
      { setas: 'f6d5', texto: 'Defende: só o cavalo de f6. É um.' },
      {
        marcas: 'd5',
        texto:
          'Três contra um: dá para tomar. Quando os números empatam, a casa está defendida e a captura costuma perder.',
      },
    ],
    pergunta: {
      texto: 'Tome em d5 começando por uma peça que valha pouco.',
      aceita: ['Nxd5', 'Bxd5'],
      dica: 'Quem toma primeiro pode ser tomado. Comece por quem vale menos.',
      certo: 'Se as pretas retomarem, você retoma também e fica com o peão a mais.',
    },
    guardar: [
      'Conte quem ataca e quem defende a casa.',
      'Tome quando seus atacantes forem mais do que os defensores.',
      'Tome primeiro com a peça de menor valor.',
    ],
  },
  {
    id: 'como-pensar',
    grupo: 'Base',
    nome: 'Como pensar a cada lance',
    resumo: 'Uma rotina curta evita a maior parte dos erros.',
    cor: 'black',
    passos: [
      {
        fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
        texto:
          'Você joga com as pretas. Veja o próximo lance das brancas e faça a primeira pergunta: o que ele quer?',
      },
      {
        lance: 'Ng5',
        setas: 'g5f7 c4f7',
        texto:
          'O cavalo de g5 e o bispo de c4 miram o peão de f7. Só o rei de e8 defende. É uma ameaça de verdade.',
      },
      {
        texto:
          'Segunda pergunta: tenho xeque, captura ou ameaça forte? Olhe todos, mesmo os que parecem ruins.',
      },
      {
        marcas: 'd5',
        texto:
          'Terceira: que lances resolvem o problema? Fechar a linha do bispo é uma ideia. Procure um lance que faça isso e ainda ganhe tempo.',
      },
      {
        texto:
          'Última, com o lance escolhido na cabeça: se eu jogar isso, qual é a melhor resposta dele?',
      },
    ],
    pergunta: {
      texto: 'Feche a linha do bispo e ataque-o ao mesmo tempo.',
      aceita: ['d5'],
      dica: 'Um peão pode entrar entre o bispo de c4 e o peão de f7.',
      certo: 'O peão fecha a diagonal, ataca o bispo e abre caminho para o bispo de c8.',
    },
    guardar: [
      'O que o último lance dele quer?',
      'Quais são os xeques, as capturas e as ameaças?',
      'Se eu jogar isso, o que ele responde?',
    ],
  },
  {
    id: 'empates',
    grupo: 'Base',
    nome: 'Os cinco jeitos de empatar',
    resumo: 'Saber quando a partida empata salva pontos, dos dois lados.',
    cor: 'white',
    passos: [
      {
        fen: '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1',
        marcas: 'g8 g7 h7',
        texto:
          'O rei de h8 não está em xeque, mas não tem casa para ir. Sem lance possível, é empate por afogamento.',
      },
      {
        fen: '7k/6Q1/6K1/8/8/8/8/8 b - - 0 1',
        texto:
          'A dama de g7 dá xeque, e o rei também não tem casa. Isso é mate. A diferença é o xeque.',
      },
      {
        fen: '4k3/8/8/8/8/8/8/2B1K3 w - - 0 1',
        texto:
          'Rei e bispo contra rei: ninguém consegue dar mate, e a partida empata na hora. Com um cavalo só é igual.',
      },
      {
        texto:
          'A mesma posição três vezes também empata. E 50 lances de cada lado sem mover peão nem capturar.',
      },
      { texto: 'O quinto jeito é o acordo entre os dois jogadores.' },
    ],
    pergunta: {
      texto: 'Dê mate em um lance, sem afogar.',
      fen: '7k/8/5K2/8/8/8/8/6Q1 w - - 0 1',
      aceita: ['Qg7#'],
      dica: 'Com o rei preso, o lance precisa ser xeque. O seu rei protege a dama.',
      certo: 'Uma casa antes, em g6, a dama afogaria o rei e a vitória viraria empate.',
    },
    guardar: [
      'Ganhando muito, confira se o rei adversário ainda tem lance.',
      'Perdendo muito, procure afogamento ou xeques sem fim.',
      'Sem peões, uma peça leve não ganha sozinha.',
    ],
  },
  {
    id: 'centro',
    grupo: 'Começo da partida',
    nome: 'O centro',
    resumo: 'Quem controla o meio do tabuleiro move as peças com mais liberdade.',
    cor: 'white',
    passos: [
      {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        marcas: 'd4 e4 d5 e5',
        texto: 'Estas quatro casas são o centro. Do centro, uma peça chega rápido a qualquer lado.',
      },
      {
        lance: 'e4',
        marcas: 'd5 f5',
        texto:
          'O peão de e4 ocupa o centro e controla d5 e f5. De quebra, abre caminho para a dama e o bispo.',
      },
      {
        lance: 'e5',
        marcas: 'd4 f4',
        texto: 'As pretas fazem o mesmo. O peão de e5 controla d4 e f4.',
      },
      {
        lance: 'Nf3',
        alcance: 'f3',
        texto:
          'Também se controla o centro com peças. O cavalo de f3 alcança d4 e e5, e ataca o peão de e5.',
      },
    ],
    pergunta: {
      fen: 'rnbqkbnr/1ppppppp/p7/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
      texto: 'As pretas gastaram um lance na borda. Ocupe a outra casa central com um peão.',
      aceita: ['d4'],
      dica: 'Um peão ao lado do peão de e4 forma dupla com ele.',
      certo: 'Dois peões lado a lado no centro controlam c5, d5, e5 e f5.',
    },
    guardar: [
      'Ocupe o centro com um peão logo no começo.',
      'Se não der para ocupar, controle com peças.',
      'Lance de peão na borda raramente ajuda na abertura.',
    ],
  },
  {
    id: 'desenvolvimento',
    grupo: 'Começo da partida',
    nome: 'Desenvolver as peças',
    resumo: 'Cada lance da abertura traz uma peça nova para o jogo.',
    cor: 'white',
    passos: [
      {
        fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
        marcas: 'b1 g1 c1 f1',
        texto:
          'Os dois cavalos e os dois bispos começam presos na primeira fileira. Tirar os quatro é o trabalho da abertura.',
      },
      { lance: 'Nf3', texto: 'Uma peça nova, e já ataca o peão de e5.' },
      { lance: 'Nc6', texto: 'As pretas defendem o peão e também trazem uma peça.' },
      {
        lance: 'Bc4',
        texto: 'Segunda peça. O bispo de c4 ocupa uma diagonal aberta e libera o caminho do roque.',
      },
      { lance: 'Bc5', texto: 'Duas peças para cada lado. Ninguém perdeu tempo.' },
      {
        marcas: 'd1',
        texto:
          'Repare na dama de d1: fica em casa. Se sai cedo, os cavalos e bispos rivais se desenvolvem atacando a dama.',
      },
    ],
    pergunta: {
      texto: 'Um lance põe o rei em segurança e traz a torre para o jogo. Qual?',
      aceita: ['O-O'],
      dica: 'É o único lance que move duas peças de uma vez. Leve o rei duas casas para o lado.',
      certo:
        'Em quatro lances você tem duas peças no jogo, o rei seguro e a torre a caminho do centro.',
    },
    guardar: [
      'Uma peça nova a cada lance.',
      'Cavalos e bispos antes da dama.',
      'Não mova a mesma peça duas vezes sem motivo.',
    ],
  },
  {
    id: 'rei-seguro',
    grupo: 'Começo da partida',
    nome: 'Rei seguro',
    resumo: 'O roque protege, desde que os peões da frente fiquem no lugar.',
    cor: 'white',
    passos: [
      {
        fen: '3r2k1/p4ppp/1pR5/8/2P5/P7/5PPP/6K1 b - - 0 1',
        marcas: 'f2 g2 h2',
        texto:
          'Os peões de f2, g2 e h2 são o escudo do rei. Quanto menos andam, melhor. Mas o escudo também prende.',
      },
      {
        lance: 'Rd1#',
        marcas: 'f1 h1',
        texto:
          'Se fosse a vez das pretas, a torre descia até d1 e era xeque-mate. Ela cobre a fileira toda, e os próprios peões fecham a saída. É o mate do corredor.',
      },
      {
        fen: '3r2k1/p4ppp/1pR5/8/2P5/P7/5PPP/6K1 w - - 0 1',
        texto: 'De volta: agora é a sua vez, e dá para resolver de uma vez.',
      },
    ],
    pergunta: {
      texto: 'Abra uma casa de fuga para o rei, movendo um peão do escudo.',
      aceita: ['h3', 'g3', 'h4', 'g4', 'f3', 'f4'],
      dica: 'Um passo de um dos três peões na frente do rei basta.',
      certo: 'Agora o rei tem saída. Um lance desses, na hora calma, evita o mate do corredor.',
    },
    guardar: [
      'Roque cedo, antes de o centro abrir.',
      'Não avance os peões do escudo sem motivo.',
      'Com torres e damas no jogo, cuide da primeira fileira.',
    ],
  },
  {
    id: 'gambito',
    grupo: 'Começo da partida',
    nome: 'O que é um gambito',
    resumo: 'Dar um peão no começo em troca de tempo ou de centro.',
    cor: 'white',
    passos: [
      {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        lance: 'd4',
        texto: 'Um gambito oferece um peão na abertura. Veja o mais conhecido.',
      },
      { lance: 'd5', texto: 'As pretas também ocupam o centro.' },
      {
        lance: 'c4',
        setas: 'c4d5',
        texto: 'O peão de c4 está sem defesa. Em troca, ele ataca d5, um peão central.',
      },
      {
        lance: 'dxc4',
        marcas: 'd4 d5 e4 e5',
        texto: 'Se as pretas tomam, o peão delas sai do centro. O caminho para e4 fica livre.',
      },
      {
        texto:
          'Antes de aceitar um gambito, pergunte o que o adversário ganha: lances de desenvolvimento, centro ou linhas contra o rei. Para se defender, desenvolva e devolva o peão se for preciso.',
      },
    ],
    pergunta: {
      texto: 'Continue como quem quer o peão de volta e o centro.',
      aceita: ['e3', 'e4', 'Nf3'],
      dica: 'Abra a diagonal do bispo de f1 ou desenvolva olhando para o centro.',
      certo: 'O peão de c4 é difícil de segurar. Você recupera e fica bem no centro.',
    },
    guardar: [
      'Gambito troca um peão por tempo, centro ou linhas abertas.',
      'Quem oferece precisa jogar rápido: a vantagem some com o tempo.',
      'Quem aceita não deve gastar lances só para guardar o peão.',
    ],
  },
  {
    id: 'colunas-abertas',
    grupo: 'Peças',
    nome: 'Torres e colunas abertas',
    resumo: 'Torre precisa de coluna sem peão. De lá ela invade.',
    cor: 'white',
    passos: [
      {
        fen: 'r4rk1/ppp2ppp/4p3/8/8/4P3/PPP2PPP/R4RK1 w - - 0 1',
        marcas: 'd1 d2 d3 d4 d5 d6 d7 d8',
        texto: 'A coluna d não tem peões: é uma coluna aberta. Quem chega primeiro manda nela.',
      },
      { lance: 'Rfd1', alcance: 'd1', texto: 'A torre de d1 enxerga a coluna inteira.' },
      {
        lance: 'h6',
        texto: 'As pretas dão uma casa ao rei, mas deixam a coluna. Agora o próximo passo: entrar.',
      },
    ],
    pergunta: {
      texto: 'Leve a torre à sétima fileira, onde moram os peões das pretas.',
      aceita: ['Rd7'],
      dica: 'A sétima é a fileira dos peões de a7, b7 e c7. Suba pela coluna aberta.',
      certo: 'A torre de d7 ataca o peão de c7 e deixa as pretas na defesa.',
    },
    guardar: [
      'Coluna sem peões é aberta. Sem peão seu, mas com peão rival, é semiaberta.',
      'Ocupe a coluna aberta com uma torre antes do adversário.',
      'O destino da torre é a sétima fileira.',
    ],
  },
  {
    id: 'posto-avancado',
    grupo: 'Peças',
    nome: 'Posto avançado',
    resumo: 'Uma casa boa de onde nenhum peão expulsa a sua peça.',
    cor: 'white',
    passos: [
      {
        fen: 'r1b2rk1/pp4pp/1n2p3/3p1p2/3P4/2P2N2/PP3PPP/R1B2RK1 w - - 0 1',
        marcas: 'e5',
        texto: 'Olhe a casa e5. O peão de d4 apoia essa casa.',
      },
      {
        marcas: 'd5 f5',
        texto:
          'Só peões das colunas d e f poderiam atacar e5, e os dois já passaram: estão em d5 e f5. Peão não volta.',
      },
      {
        marcas: 'e5',
        texto:
          'Casa apoiada por peão seu, que nenhum peão rival ataca: é um posto avançado. O melhor morador é um cavalo.',
      },
    ],
    pergunta: {
      texto: 'Ocupe o posto avançado.',
      aceita: ['Ne5'],
      dica: 'Que peça sua chega a e5 em um lance?',
      certo:
        'Dali o cavalo de e5 alcança as duas alas. Para tirá-lo, as pretas precisam trocar uma peça.',
    },
    guardar: [
      'Procure casas que os peões rivais não atacam mais.',
      'Apoie a casa com um peão.',
      'Cavalo no posto avançado costuma render mais do que bispo.',
    ],
  },
  {
    id: 'bispo-bom-e-ruim',
    grupo: 'Peças',
    nome: 'Bispo bom, bispo ruim',
    resumo: 'O que decide é a cor das casas dos seus próprios peões.',
    cor: 'white',
    passos: [
      {
        fen: '6k1/1b3ppp/p3p3/1p1pP3/3P4/P2B4/1P3PPP/6K1 w - - 0 1',
        alcance: 'd3',
        texto:
          'O bispo de d3 anda por casas claras. Os peões brancos do centro estão em casas escuras e não atrapalham.',
      },
      {
        alcance: 'b7',
        texto:
          'O bispo de b7 também anda por casas claras, mas os peões de a6, b5, d5 e e6 estão nelas. Ele fica preso atrás dos próprios peões.',
      },
      {
        texto:
          'O primeiro é um bispo bom. O segundo é um bispo ruim. Os dois valem 3 na tabela, e jogam muito diferente.',
      },
    ],
    pergunta: {
      fen: '1n4k1/pb3ppp/1p2p3/3pP3/3P4/2NB4/PP3PPP/6K1 b - - 0 1',
      texto:
        'Agora você joga com as pretas. Ofereça a troca do seu bispo ruim pelo bispo bom das brancas.',
      aceita: ['Ba6'],
      dica: 'Ponha o bispo de b7 na mesma diagonal do bispo de d3, com o cavalo de b8 defendendo.',
      certo:
        'Se as brancas tomarem, o cavalo de b8 retoma. Trocar a peça ruim por uma boa é lucro.',
    },
    guardar: [
      'Ponha seus peões na cor contrária à do seu bispo.',
      'Bispo ruim: troque ou tire para fora da cadeia de peões.',
      'Com os dois bispos, abra o jogo.',
    ],
  },
  {
    id: 'bispo-ou-cavalo',
    grupo: 'Peças',
    nome: 'Bispo ou cavalo',
    resumo: 'Os dois valem 3. Quem é melhor depende dos peões.',
    cor: 'white',
    passos: [
      {
        fen: '6k1/pp3ppp/2n5/8/8/3B4/PP3PPP/6K1 w - - 0 1',
        alcance: 'd3',
        texto:
          'Posição aberta, com peões dos dois lados. O bispo de d3 olha para as duas alas ao mesmo tempo.',
      },
      {
        alcance: 'c6',
        texto: 'O cavalo de c6 anda pouco por vez. Para trocar de ala, precisa de vários lances.',
      },
      {
        fen: '6k1/8/1p1p1p1p/pPpPpPpP/P1P1P1P1/3N4/3b4/6K1 w - - 0 1',
        alcance: 'd2',
        texto:
          'Aqui tudo está travado. O bispo de d2 esbarra nos peões, e o cavalo de d3 pula por cima deles.',
      },
      {
        fen: '6k1/pp3ppp/8/8/8/3BB3/PP3PPP/6K1 w - - 0 1',
        setas: 'd3h7 e3a7',
        texto:
          'Dois bispos juntos cobrem as duas cores. Em posição aberta, esse par vale um pouco mais que 6.',
      },
    ],
    pergunta: {
      texto: 'O cavalo de a5 está na borda. Tire todas as casas dele.',
      fen: '6k1/5ppp/p7/n7/8/1P3B2/5PPP/6K1 w - - 0 1',
      aceita: ['Bd5'],
      dica: 'O cavalo de a5 pode ir a b7, c6, c4 e b3. De onde um bispo vê as quatro?',
      certo: 'O cavalo ficou sem saída, e o seu peão de b3 ameaça avançar para atacá-lo.',
    },
    guardar: [
      'Posição aberta e peões nas duas alas: bispo.',
      'Posição travada: cavalo.',
      'Cavalo na borda fica fácil de prender.',
      'Não entregue o par de bispos sem ganhar algo em troca.',
    ],
  },
  {
    id: 'torre-na-setima',
    grupo: 'Peças',
    nome: 'Torre na sétima fileira',
    resumo: 'Lá ela ataca peões e prende o rei.',
    cor: 'white',
    passos: [
      {
        fen: '6k1/pp3ppp/8/8/8/8/PP3PPP/3R2K1 w - - 0 1',
        lance: 'Rd7',
        setas: 'd7b7 d7f7',
        texto: 'A torre entra em d7. Todos os peões das pretas ainda estão nessa fileira.',
      },
      {
        marcas: 'f8 g8 h8',
        texto:
          'O rei de g8 também sofre: enquanto a torre estiver ali, ele não passa da última fileira pelo centro.',
      },
      {
        fen: '5rk1/1R1R2pp/8/8/8/8/5PPP/6K1 w - - 0 1',
        setas: 'd7g7 b7g7',
        texto:
          'Com duas torres na sétima, a ameaça é tomar em g7 com xeque, depois em h7, e dar mate.',
      },
    ],
    pergunta: {
      texto: 'Ponha a sua torre na melhor fileira.',
      fen: '1r4k1/pp3ppp/8/8/8/7P/PP3PP1/2R3K1 w - - 0 1',
      aceita: ['Rc7'],
      dica: 'A torre de c1 já tem uma coluna aberta. Siga até onde estão os peões.',
      certo: 'A torre ataca b7, e a torre de b8 fica presa na defesa.',
    },
    guardar: [
      'Coluna aberta é o caminho. A sétima é o destino.',
      'A torre ativa vale mais que um peão parado.',
      'Antes de entrar, confira se a sua última fileira está segura.',
    ],
  },
  {
    id: 'peao-isolado',
    grupo: 'Peões',
    nome: 'Peão isolado',
    resumo: 'Sem peão ao lado, ele depende das peças para se defender.',
    cor: 'white',
    passos: [
      {
        fen: 'r2q1rk1/pp3ppp/2n1bn2/3p4/8/2N2N2/PP2BPPP/R2Q1RK1 w - - 0 1',
        marcas: 'd5',
        texto: 'O peão de d5 está isolado: as pretas não têm peão nas colunas c e e.',
      },
      {
        setas: 'c3d5 d1d5',
        texto:
          'Só peças podem defendê-lo. O cavalo de c3 e a dama de d1 já atacam, e as pretas ficam presas à defesa.',
      },
      {
        marcas: 'd4',
        texto:
          'A casa da frente é ainda mais importante. Nenhum peão preto ataca d4: uma peça ali trava o peão e não é expulsa.',
      },
    ],
    pergunta: {
      texto: 'Bloqueie o peão isolado com a melhor peça para isso.',
      aceita: ['Nd4'],
      dica: 'O cavalo é o melhor bloqueador. Qual deles chega a d4?',
      certo: 'O cavalo de d4 trava o peão e continua ativo. Agora dá para atacar o peão com calma.',
    },
    guardar: [
      'Contra o peão isolado: primeiro bloqueie, depois ataque.',
      'Trocas de peças costumam favorecer quem joga contra ele.',
      'Com o peão isolado: use o espaço e procure o ataque antes do final.',
    ],
  },
  {
    id: 'peoes-dobrados',
    grupo: 'Peões',
    nome: 'Peões dobrados',
    resumo: 'Dois peões na mesma coluna não se defendem. Às vezes compensa.',
    cor: 'white',
    passos: [
      {
        fen: 'r1bqkbnr/1ppp1ppp/p1n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4',
        texto: 'Peões dobrados nascem de uma captura. Veja.',
      },
      { lance: 'Bxc6', texto: 'As brancas trocam o bispo pelo cavalo.' },
      {
        lance: 'dxc6',
        marcas: 'c6 c7',
        texto:
          'Agora há dois peões na coluna c: o peão de c6 e o peão de c7. Um não defende o outro.',
      },
      {
        marcas: 'd8 c8',
        texto:
          'Em troca, as pretas abriram a coluna d para a dama de d8 e a diagonal do bispo de c8. Defeito e compensação andam juntos.',
      },
    ],
    pergunta: {
      fen: '1r4k1/p1p2ppp/2p5/8/8/1P6/P1P2PPP/3R2K1 w - - 0 1',
      texto: 'No final, com menos peças, o defeito pesa mais. Ataque o peão de c7 com a torre.',
      aceita: ['Rd7'],
      dica: 'Entre na sétima fileira pela coluna aberta.',
      certo: 'A torre de d7 ataca o peão de c7 e o peão de a7. As pretas não defendem os dois.',
    },
    guardar: [
      'Peões dobrados não se defendem.',
      'Quem dobra ganha em troca uma coluna ou uma diagonal aberta.',
      'Quanto mais perto do final, mais o defeito aparece.',
    ],
  },
  {
    id: 'casas-fracas',
    grupo: 'Peões',
    nome: 'Casas fracas',
    resumo: 'Cada avanço de peão deixa para trás casas que ele não defende mais.',
    cor: 'white',
    passos: [
      {
        fen: 'r4rk1/ppp2ppp/3p4/8/8/2P2Q2/PP3PPP/R1B2RK1 b - - 0 1',
        marcas: 'f6 h6',
        texto: 'O peão de g7 defende f6 e h6. Veja o que acontece quando ele anda.',
      },
      {
        lance: 'g6',
        marcas: 'f6 h6',
        texto:
          'Agora nenhum peão defende f6 nem h6. São casas fracas, e ficam ao lado do rei de g8.',
      },
      {
        setas: 'c1h6 f3f6',
        texto:
          'Um bispo de casas escuras defenderia essas casas. As pretas não têm. As brancas têm, e a dama de f3 também mira f6.',
      },
    ],
    pergunta: {
      texto: 'Ponha o bispo na casa fraca e ataque a torre ao mesmo tempo.',
      aceita: ['Bh6'],
      dica: 'O bispo de c1 tem a diagonal livre até a borda.',
      certo:
        'O bispo de h6 ataca a torre de f8 e cobre g7. Em seguida a dama pode entrar em f6, com ameaça de mate.',
    },
    guardar: [
      'Casa fraca é a que nenhum peão pode mais defender.',
      'Perto do rei, casa fraca é porta de entrada.',
      'Depois de avançar g6 ou g3, guarde o bispo dessa diagonal.',
    ],
  },
  {
    id: 'peao-passado',
    grupo: 'Peões',
    nome: 'Peão passado',
    resumo: 'Sem peão rival à frente nem ao lado, ele quer virar dama.',
    cor: 'white',
    passos: [
      {
        fen: '8/8/8/P6k/8/8/8/K7 w - - 0 1',
        marcas: 'a6 a7 a8',
        texto: 'O peão de a5 é passado: nenhum peão preto pode parar ou tomar. Faltam três casas.',
      },
      {
        marcas: 'a5 d5 d8 a8',
        texto:
          'Para saber se o rei preto alcança, imagine um quadrado: do peão até o fim, e o mesmo tanto para o lado. Aqui ele vai de a5 a d8.',
      },
      {
        marcas: 'h5',
        texto:
          'O rei de h5 está fora do quadrado. Mesmo que jogasse agora, só chegaria à coluna g.',
      },
    ],
    pergunta: {
      texto: 'O rei está longe. O que fazer com o peão?',
      aceita: ['a6'],
      dica: 'Conte: são três lances até a última fileira. Não gaste nenhum.',
      certo: 'O peão corre e o rei não alcança. Contar o quadrado poupa calcular lance por lance.',
    },
    guardar: [
      'Peão passado precisa andar.',
      'Rei fora do quadrado não alcança o peão.',
      'Torre atrás do peão passado, seu ou do adversário.',
    ],
  },
  {
    id: 'corrente-de-peoes',
    grupo: 'Peões',
    nome: 'Corrente de peões',
    resumo: 'Um peão segura o outro. O ponto fraco é a base.',
    cor: 'white',
    passos: [
      {
        fen: 'rnbqkbnr/ppp2ppp/4p3/3pP3/3P4/8/PPP2PPP/RNBQKBNR b KQkq - 0 3',
        marcas: 'd4 e5',
        texto:
          'O peão de d4 segura o peão de e5. É uma corrente. A base é d4, porque nenhum peão a defende agora.',
      },
      { marcas: 'e6 d5', texto: 'As pretas também têm a sua: o peão de e6 segura o peão de d5.' },
      {
        lance: 'c5',
        setas: 'c5d4',
        texto:
          'Corrente se ataca pela base. O peão de c5 bate em d4. Se a base cai, a ponta fica solta.',
      },
      {
        marcas: 'f6 g5 h5',
        texto:
          'O peão de e5 tira a casa f6 do cavalo preto. Por isso as brancas costumam jogar na ala do rei, e as pretas na ala da dama.',
      },
    ],
    pergunta: {
      texto: 'Segure a base da corrente com outro peão.',
      aceita: ['c3'],
      dica: 'Peão defende na diagonal. Qual deles pode ficar uma fileira atrás de d4, na coluna ao lado?',
      certo: 'Se as pretas tomarem em d4, o peão de c3 retoma e a corrente continua.',
    },
    guardar: [
      'Defenda a sua base com peão.',
      'Ataque a corrente adversária pela base.',
      'A ponta da corrente mostra o lado em que você tem mais espaço.',
    ],
  },
  {
    id: 'maioria-e-ruptura',
    grupo: 'Peões',
    nome: 'Maioria e ruptura',
    resumo: 'Com mais peões de um lado, dá para criar um passado.',
    cor: 'white',
    passos: [
      {
        fen: '6k1/p4ppp/8/8/8/8/PP3PPP/6K1 w - - 0 1',
        marcas: 'a2 b2 a7',
        texto:
          'Na ala da dama são dois peões brancos contra um. Isso é uma maioria. Bem conduzida, ela vira um peão passado.',
      },
      {
        lance: 'b4',
        setas: 'b4b5',
        texto: 'Avança primeiro o peão que não tem rival na frente. Aqui é o da coluna b.',
      },
      { texto: 'Se o peão de a2 fosse na frente, o peão de a7 poderia travar os dois.' },
      {
        fen: '6k1/pp4pp/8/8/8/8/PPP3PP/6K1 w - - 0 1',
        texto:
          'Quanto mais longe do rei adversário estiver a maioria, melhor. Ele precisa correr até lá.',
      },
    ],
    pergunta: {
      texto: 'Três contra três, mas os seus peões estão muito mais perto. Force um peão passado.',
      fen: '8/ppp5/8/PPP5/8/6k1/8/6K1 w - - 0 1',
      aceita: ['b6'],
      dica: 'Entregue um peão para desviar os outros. Comece pelo do meio.',
      certo:
        'Seja qual for a captura, um peão vizinho avança e abre caminho. Um deles chega à oitava.',
    },
    guardar: [
      'Maioria serve para criar peão passado.',
      'Comece pelo peão sem rival na frente.',
      'Peões avançados podem romper mesmo contra o mesmo número.',
    ],
  },
  {
    id: 'quando-trocar',
    grupo: 'Decisões',
    nome: 'Quando trocar peças',
    resumo: 'Trocar não é neutro. Alguém sempre sai ganhando.',
    cor: 'white',
    passos: [
      {
        fen: '3rk3/pp3ppp/8/8/8/5N2/PP3PPP/3R2K1 w - - 0 1',
        marcas: 'f3',
        texto:
          'As brancas têm um cavalo a mais. O resto é igual: uma torre e cinco peões para cada lado.',
      },
      {
        setas: 'd1d8',
        texto:
          'Com as torres no tabuleiro, as pretas ainda têm como atacar. Sem elas, ficam só rei e peões contra um cavalo.',
      },
      {
        texto:
          'Por isso a regra: na frente no material, troque peças e guarde os peões. Atrás, faça o contrário.',
      },
    ],
    pergunta: {
      texto: 'Simplifique a posição.',
      aceita: ['Rxd8+'],
      dica: 'As torres se encaram na coluna d.',
      certo: 'Depois que o rei retoma, seu cavalo a mais decide sem susto.',
    },
    guardar: [
      'Na frente: troque peças, não peões.',
      'Atrás: evite trocar peças e troque peões.',
      'Troque a sua peça ruim pela peça boa do adversário.',
      'Com pouco espaço, cada troca alivia.',
    ],
  },
  {
    id: 'ataque-ao-rei',
    grupo: 'Decisões',
    nome: 'Quando atacar o rei',
    resumo: 'Ataque é conta: quantas peças suas contra quantas defesas.',
    cor: 'white',
    passos: [
      {
        fen: '5rk1/pp3ppp/4pn2/8/8/3B3Q/PP3PPP/6K1 w - - 0 1',
        setas: 'h3h7 d3h7',
        texto: 'A dama e o bispo de d3 miram h7. São dois atacantes.',
      },
      {
        setas: 'f6h7 g8h7',
        texto: 'O cavalo de f6 e o rei defendem. Dois contra dois: tomar em h7 agora não funciona.',
      },
      {
        fen: '5rk1/pp3ppp/4p3/8/8/3B3Q/PP3PPP/6K1 w - - 0 1',
        lance: 'Qxh7#',
        texto:
          'Sem o cavalo, o rei defende sozinho, e a dama dá mate. Tirar um defensor vale tanto quanto trazer mais um atacante.',
      },
      {
        texto:
          'Antes de atacar, confira também o seu rei e o centro. Se o adversário puder abrir o centro, o ataque pela ala costuma chegar tarde.',
      },
    ],
    pergunta: {
      texto: 'Agora há mais um bispo no jogo. Tire o defensor.',
      fen: '5rk1/pp3ppp/4pn2/6B1/8/3B3Q/PP3PPP/6K1 w - - 0 1',
      aceita: ['Bxf6'],
      dica: 'Quem defende h7 além do rei?',
      certo: 'Se o peão retomar, há mate em h7. Se não, você ficou com uma peça a mais.',
    },
    guardar: [
      'Conte atacantes e defensores na casa certa.',
      'Traga mais uma peça antes de sacrificar.',
      'Trocar o defensor é atacar.',
      'Centro firme primeiro, ataque depois.',
    ],
  },
  {
    id: 'posicao-pior',
    grupo: 'Decisões',
    nome: 'Como jogar pior',
    resumo: 'Posição ruim não é partida perdida. Crie problemas.',
    cor: 'white',
    passos: [
      {
        fen: '6k1/6p1/8/7Q/8/8/qr6/6K1 w - - 0 1',
        texto:
          'As pretas têm uma torre a mais. Lance normal aqui perde. Pare e procure recursos, em ordem.',
      },
      { texto: 'Primeiro: dá para trocar as peças que atacam? Aqui não dá.' },
      {
        marcas: 'f7 h7',
        texto:
          'Segundo: o rei adversário também está exposto? O rei de g8 perdeu os peões de f7 e h7. Aí está a chance.',
      },
      {
        texto:
          'Terceiro: existe empate? Xeques sem fim, afogamento ou um final que se segura valem meio ponto.',
      },
    ],
    pergunta: {
      texto: 'Salve a partida.',
      aceita: ['Qe8+'],
      dica: 'Procure um xeque que se repita. O rei só pode ir e voltar.',
      certo: 'O rei vai a h7, a dama volta a h5 com xeque, e tudo se repete. Empate.',
    },
    guardar: [
      'Atrás, evite trocar peças, menos as que atacam o seu rei.',
      'Procure o rei adversário antes de aceitar a derrota.',
      'Escolha o lance que dá mais trabalho ao adversário.',
      'Lembre os empates: xeque perpétuo e afogamento.',
    ],
  },
];

/** Aula que trata do defeito ou do hábito apontado pelo professor. */
const POR_ASSUNTO: Record<string, string> = {
  'perde-roque': 'rei-seguro',
  escudo: 'rei-seguro',
  'mate-sofrido': 'rei-seguro',
  'dama-cedo': 'desenvolvimento',
  'de-novo': 'desenvolvimento',
  borda: 'valor-das-pecas',
  passiva: 'valor-das-pecas',
  isola: 'peao-isolado',
  dobra: 'peoes-dobrados',
  'troca-atras': 'quando-trocar',
  'casa-atacada': 'contar',
  defesa: 'contar',
  'ameaca-ignorada': 'como-pensar',
  'tatica-sofrida': 'como-pensar',
  'captura-perdida': 'como-pensar',
};
export const aulaDoAssunto = (assunto: string | null): AulaDeTeoria | undefined =>
  assunto ? TEORIA.find((a) => a.id === POR_ASSUNTO[assunto]) : undefined;
export const ASSUNTOS = Object.values(POR_ASSUNTO);
