# Fase 2: professor e revisão

Começou e terminou em 22/12/2026, a pedido do dono, logo depois da Fase 1.

## Pronto quando

1. 200 posições de referência têm o fato esperado.
2. 60 posições de plano têm a ideia esperada e a condição de parada.
3. Nenhum plano oferecido perde mais de 5 pontos de chance.
4. O mapa não muda de estado com uma única prova.
5. Nenhum comentário cita casa ou lance inexistente.

| Critério | Resultado |
|---|---|
| 1 | Cumprido: 447 posições, 475 de 489 temas achados (97%) |
| 2 | Cumprido: 60 de 60 |
| 3 | Cumprido nas 60 posições. Fora delas, vale a conferência rápida com folga de 2 pontos |
| 4 | Cumprido: 1.500 histórias sorteadas |
| 5 | Cumprido: mais de 2.000 textos |

## Entregas, publicadas uma a uma

| Entrega | Situação |
|---|---|
| **1. Revisão da partida:** classe de cada lance, precisão, abertura, comentário, uma lição e até cinco momentos para tentar de novo, com dicas | Pronta |
| **2. Professor na partida:** aviso de ameaça, dicas em quatro passos, objetivo e plano conferido pelo motor | Pronta |
| **3. Mapa de habilidades,** primeira versão | Pronta |
| **4. Importar** do Chess.com, do Lichess e de PGN | Pronta |

## Como o comentário é feito

1. O Stockfish dá as duas melhores linhas de cada posição, com até 250 ms por posição.
2. `packages/core/src/fatos.ts` procura na linha do motor: mate, peça solta, garfo, cravada, espeto, ataque descoberto, peça presa e promoção.
3. `comentario.ts` escolhe um fato e escreve a frase. Não há modelo de linguagem.
4. O validador confere cada peça, casa e lance da frase. Se algo não existir, a frase não aparece.

## Medidas

- **Fatos:** 475 dos 489 temas marcados pelo Lichess em 447 exercícios (97%). Mate, peça solta e última fileira: todos. Os mais fracos são cravada (30 de 34) e ataque descoberto (47 de 53). Os casos perdidos continuam no teste, sem serem retirados.
- **Erros explicados:** em partidas de bots de 900 a 1300, cerca de 6 em cada 10 lances que perdem mais de 10 pontos recebem explicação. Os outros mostram só a classe.

- **Texto do professor:** mais de 2.000 comentários, ameaças e dicas conferidos por um verificador à parte, que lê só o tabuleiro e os lances legais. Nenhum citou peça, casa ou lance inexistente.
- **Planos:** 60 posições, cinco para cada um dos 12 planos, escritas antes de rodar o código. A ideia esperada e a condição de parada batem em todas.
- **Custo dos planos:** cada plano oferecido nessas 60 posições é conferido de novo com o dobro ou mais do tempo, e nenhum perde mais de 5 pontos. Na primeira medida, um perdia 5,2. A partida passou a oferecer só o que perde até 3 na conferência rápida.

## O mapa, primeira versão

São 17 habilidades em 7 áreas: só as que uma partida revisada consegue provar. As cerca de 60 da especificação chegam com os treinos.

- Uma partida dá no máximo uma prova por habilidade, e só da que teve chance de aparecer.
- O estado muda quando a faixa de 80% inteira passa do limite **e** duas fontes seguidas concordam. Erro nunca promove e acerto nunca manda para o treino.
- Testado em 1.500 histórias sorteadas: nenhuma prova sozinha mudou um estado assentado.
- Os pesos são ponto de partida. Falta compará-los com o que a pessoa acerta depois, o que depende de uso real (Fase 5).

## Importação

- Busca as 20 últimas partidas terminadas, sem bala, direto do navegador para o site escolhido. Só o nome de usuário sai do aparelho. Não há senha nem conta.
- PGN com variações, partida em andamento ou posição montada: a linha principal entra, e as outras duas ficam de fora.
- Quando o arquivo não diz como a partida acabou, o app mostra só o resultado.
- Partida importada não altera a força usada para escolher bots.
- O Chess.com e o Lichess barram navegador automático. Os testes usam respostas simuladas no formato real, e a busca de verdade foi conferida à mão em um navegador comum.

## Conferido no site publicado

Com 20 partidas públicas do Lichess e 20 do Chess.com, em um navegador comum. As duas análises rodaram ao mesmo tempo no mesmo computador e levaram cerca de 14 segundos por partida. Em 4 minutos, 17 e 16 das 20 tinham terminado. Falta medir em um celular.

## Em aberto

- **Rigor do mapa.** "Firme" quer dizer que a pessoa acerta em mais da metade das partidas em que a habilidade aparece. Pode ser generoso demais. Só dá para ajustar com partidas de quem usa o app.
- **"Já sei isso"** e os exercícios de confirmação dependem dos treinos da Fase 3.

## Fora desta fase

- "Transformar em cartão" e "treinar o tema" dependem da Fase 3. "Ver o trecho do livro", da Fase 6.
- Exigência ajustada ao rating com o Maia: fica para depois de medir com partidas reais.
