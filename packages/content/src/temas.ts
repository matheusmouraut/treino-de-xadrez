/** Aulas curtas dos temas de tática. Textos próprios, sem casa nem lance: os exemplos vêm depois. */
export type AulaDeTema = { oque: string; achar: string[]; cuidado: string };

export const AULAS: Record<string, AulaDeTema> = {
  'mate-em-1': {
    oque: 'Um único lance deixa o rei em xeque, sem fuga, sem bloqueio e sem captura.',
    achar: [
      'Liste todos os seus xeques, até os que parecem ruins.',
      'Em cada um, olhe as casas em volta do rei: alguma sobra?',
      'Confira se dá para tomar a peça que dá xeque ou pôr algo na frente.',
    ],
    cuidado: 'Xeque não é mate. Uma casa livre basta para o rei escapar.',
  },
  'mate-em-varios': {
    oque: 'Uma sequência de xeques ou ameaças que não deixa o rei escapar.',
    achar: [
      'Comece pelos xeques: eles deixam poucas respostas.',
      'Depois de cada resposta, procure o próximo xeque.',
      'Se o mate quase funciona, veja qual casa ainda está livre e tire essa casa antes.',
    ],
    cuidado: 'Conte todas as respostas do adversário, não só a que você quer.',
  },
  garfo: {
    oque: 'Uma peça ataca duas ao mesmo tempo. O adversário só consegue salvar uma.',
    achar: [
      'Procure peças sem defesa e o rei: são os melhores alvos.',
      'Veja se um cavalo, peão ou dama alcança dois alvos com um salto.',
      'Um garfo com xeque é o mais forte, porque a resposta é obrigatória.',
    ],
    cuidado: 'A peça que faz o garfo não pode ser tomada de graça.',
  },
  linha: {
    oque: 'Duas peças na mesma linha. Na cravada, a da frente não pode sair. No espeto, ela sai e a de trás cai.',
    achar: [
      'Olhe filas, colunas e diagonais que ligam o rei ou a dama a outra peça.',
      'Leve um bispo, torre ou dama para essa linha.',
      'Peça cravada não defende de verdade: ataque de novo.',
    ],
    cuidado: 'Quem está cravado contra a dama pode sair. Contra o rei, não.',
  },
  descoberto: {
    oque: 'Uma peça sai da frente e a que estava atrás passa a atacar. São duas ameaças em um lance.',
    achar: [
      'Procure uma peça sua entre outra peça sua e um alvo.',
      'Mova a da frente criando uma segunda ameaça, de preferência com xeque.',
      'O alvo da peça de trás é o que você vai ganhar.',
    ],
    cuidado: 'Se a peça da frente não ameaça nada, o adversário tem tempo de arrumar.',
  },
  presa: {
    oque: 'Uma peça atacada que não tem casa segura para ir.',
    achar: [
      'Veja quais peças do adversário têm poucas casas, como bispos e damas no meio dos seus peões.',
      'Tire a última saída antes de atacar.',
      'Um peão costuma ser o melhor atacante.',
    ],
    cuidado: 'Atacar cedo demais dá tempo para a peça escapar.',
  },
  'peca-de-graca': {
    oque: 'Uma peça sem defesa, ou com menos defensores que atacantes.',
    achar: [
      'Depois de cada lance do adversário, pergunte o que ficou sem defesa.',
      'Conte quem ataca e quem defende.',
      'Tome primeiro com a peça de menor valor.',
    ],
    cuidado: 'Antes de tomar, veja se não é uma armadilha contra o seu rei.',
  },
  'ultima-fileira': {
    oque: 'O rei fica preso atrás dos próprios peões e uma torre ou dama entra pela última fileira.',
    achar: [
      'Veja se o rei tem uma casa para subir.',
      'Conte quem defende a última fileira.',
      'Troque ou desvie o defensor e entre.',
    ],
    cuidado: 'O seu rei pode ter o mesmo problema. Abra uma saída quando der.',
  },
  'mate-abafado': {
    oque: 'O rei está cercado pelas próprias peças e o cavalo dá o xeque final.',
    achar: [
      'Procure um rei no canto com torre e peões colados.',
      'Veja se o cavalo chega na casa do xeque.',
      'Se sobrar uma casa livre, force o adversário a ocupá-la.',
    ],
    cuidado: 'Funciona porque o cavalo salta. Confira se ele não pode ser tomado.',
  },
  'ataque-f7': {
    oque: 'No começo da partida, f7 e f2 são defendidas só pelo rei. É o alvo mais fácil.',
    achar: [
      'Conte quantas peças suas olham para essa casa.',
      'Com duas atacando e só o rei defendendo, procure o golpe.',
      'Depois da captura, o rei perde o roque e vira alvo.',
    ],
    cuidado: 'Atacar f7 só com duas peças, sem desenvolver o resto, costuma dar errado.',
  },
  defesa: {
    oque: 'Às vezes o melhor lance é o único que segura a posição.',
    achar: [
      'Descubra exatamente o que o adversário ameaça.',
      'Liste as saídas: fugir, bloquear, tomar, defender ou contra-atacar.',
      'Prefira a que cria uma ameaça sua ao mesmo tempo.',
    ],
    cuidado: 'Não jogue o primeiro lance que defende. Veja se ele não cria outro problema.',
  },
  'posicao-calma': {
    oque: 'Não há golpe. O objetivo é melhorar a posição sem entregar nada.',
    achar: [
      'Confirme que não há xeque, captura ou ameaça que funcione.',
      'Veja o que o adversário quer fazer.',
      'Melhore a sua pior peça ou deixe tudo defendido.',
    ],
    cuidado: 'Procurar golpe onde não há é a origem de muitos erros.',
  },
  promocao: {
    oque: 'Um peão perto da última casa vale mais que uma peça. Às vezes compensa sacrificar para ele passar.',
    achar: [
      'Conte os lances até a promoção.',
      'Descubra qual peça segura o peão e tire essa peça do caminho.',
      'Lembre que dá para promover a cavalo, com xeque.',
    ],
    cuidado: 'Confira se a dama nova não é tomada logo em seguida.',
  },
  'final-de-peoes': {
    oque: 'Só reis e peões. Um lance de diferença muda vitória em empate.',
    achar: [
      'Conte a corrida: quem promove primeiro?',
      'Leve o rei para a frente do seu peão.',
      'Use a oposição para tirar o rei adversário do caminho.',
    ],
    cuidado: 'Não avance o peão antes de saber se o rei consegue acompanhar.',
  },
  'final-com-pecas': {
    oque: 'Poucas peças no tabuleiro. O rei ajuda e cada peão pode virar dama.',
    achar: [
      'Procure peças soltas e xeques que ganham tempo.',
      'Ative o rei e ponha a torre atrás dos peões passados.',
      'Pense em qual final sobra depois de cada troca.',
    ],
    cuidado: 'Antes de trocar a última peça, confira se o final de peões é seu.',
  },
};
