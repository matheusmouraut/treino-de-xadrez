# Fase 2: professor e revisão

Começou em 22/12/2026, a pedido do dono, logo depois da Fase 1.

## Pronto quando

1. 200 posições de referência têm o fato esperado.
2. 60 posições de plano têm a ideia esperada e a condição de parada.
3. Nenhum plano oferecido perde mais de 5 pontos de chance.
4. O mapa não muda de estado com uma única prova.
5. Nenhum comentário cita casa ou lance inexistente.

## Entregas, publicadas uma a uma

| Entrega | Situação |
|---|---|
| **1. Revisão da partida:** classe de cada lance, precisão, abertura, comentário, uma lição e até cinco momentos para tentar de novo, com dicas | Pronta |
| **2. Professor na partida:** aviso de ameaça, dicas em quatro passos, objetivo e plano conferido pelo motor | A fazer |
| **3. Mapa de habilidades,** primeira versão | A fazer |
| **4. Importar** do Chess.com, do Lichess e de PGN | A fazer |

## Como o comentário é feito

1. O Stockfish dá as duas melhores linhas de cada posição, com até 250 ms por posição.
2. `packages/core/src/fatos.ts` procura na linha do motor: mate, peça solta, garfo, cravada, espeto, ataque descoberto, peça presa e promoção.
3. `comentario.ts` escolhe um fato e escreve a frase. Não há modelo de linguagem.
4. O validador confere cada peça, casa e lance da frase. Se algo não existir, a frase não aparece.

## Medidas

- **Fatos:** 475 dos 489 temas marcados pelo Lichess em 447 exercícios (97%). Mate, peça solta e última fileira: todos. Os mais fracos são cravada (30 de 34) e ataque descoberto (47 de 53). Os casos perdidos continuam no teste, sem serem retirados.
- **Erros explicados:** em partidas de bots de 900 a 1300, cerca de 6 em cada 10 lances que perdem mais de 10 pontos recebem explicação. Os outros mostram só a classe.

## Fora desta fase

- "Transformar em cartão" e "treinar o tema" dependem da Fase 3. "Ver o trecho do livro", da Fase 6.
- Exigência ajustada ao rating com o Maia: fica para depois de medir com partidas reais.
