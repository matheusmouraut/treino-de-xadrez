# Fase 4: aberturas e finais

Começou e terminou em 23/12/2026. A primeira versão de aberturas e finais veio adiantada na Fase 3.

## Pronto quando

1. Todas as linhas são validadas por código.
2. Os finais são julgados pela tabela.

## Entregas

| Entrega | Situação |
|---|---|
| Meu repertório: escolher aberturas, trocar as que conflitam, ver o que falta responder | Pronta |
| Repertório comparado com as partidas: lance do rival sem resposta e lance seu fora do plano | Pronta |
| Próxima linha a estudar pela frequência nas suas partidas, também na tela Hoje | Pronta |
| Professor explica todo lance, dos dois lados, com classe, motivo, princípio e o que era melhor | Pronta |
| Cores por classe no tabuleiro, na lista, no gráfico e na contagem da revisão | Pronta |
| Teoria: 22 aulas com pergunta no tabuleiro, ligadas aos erros da revisão | Pronta |
| Linhas próprias, montadas no tabuleiro e conferidas pelo motor | Pronta |
| Explorador com os nomes da base do Lichess e os resultados das suas partidas | Pronta. A frequência de outros jogadores entrou em 23/12/2026, da base CC0 do Lichess |
| Praticar o repertório contra as respostas que os jogadores mais dão, por faixa de rating | Pronta em 23/12/2026 |
| Montar posição peça por peça e levar para a análise | Pronta em 23/12/2026 |
| Tabuleiro de análise: três linhas do motor, FEN e PGN, e jogar a partir da posição | Pronta |
| Estatísticas: aberturas, cor, hora, fase, peça, precisão, vantagem e aperto | Pronta |
| Exercício do dia, com os seis dias anteriores | Pronta |
| Duelo de táticas contra rival simulado | Pronta |
| Visão do tabuleiro: achar a casa, cor da casa, caminho do cavalo | Pronta |
| 27 conquistas e sequência de dias | Pronta |
| Simultânea contra 3, 5 ou 8 rivais | Pronta |
| Peças sorteadas e partida a partir de qualquer posição | Pronta. O roque do Chess960 entrou em 23/12/2026 |
| Mais linhas nas 10 aberturas: de 27 para 56, com motivo em cada lance e cada lance medido no motor | Pronta |
| Partidas comentadas: 7 clássicas, com os lances conferidos na fonte e 17 momentos para achar o lance | Pronta |
| Catálogo de planos completo: de 12 para 25, com aula e cinco posições de referência cada | Pronta |
| Mais finais, de 11 para 19, conferidos na tabela exata, com cartão que traz cada um de volta | Pronta |

## Regras que o código garante

- Nenhum dos planos oferecidos nas 125 posições de referência perde mais de 5 pontos, conferido com mais cálculo.
- Colocar uma abertura tira só as que pedem outro lance na mesma posição.
- A mesma posição por outra ordem de lances conta como repertório.
- Um lance do rival só vira buraco das suas partidas a partir da segunda vez.
- As frequências de fora vêm só da base aberta do Lichess, com o mês e a quantidade de partidas à vista. As da pessoa são das últimas 200 partidas dela.
- No treino do repertório, o primeiro lance do rival sempre leva às linhas escolhidas. Depois ele joga o que os jogadores jogam, e o treino mostra onde falta resposta.
- Linha nova de uma abertura entra no fim da lista: o cartão de quem já estuda é pela posição na lista.
- Linha própria convive com as do app, mesmo com outro lance na mesma posição.
- Partida em andamento não abre no tabuleiro de análise.
- Porcentagem de pontos só aparece com cinco partidas ou mais.
- Partida de posição montada ou sorteada é sempre livre: não muda força, mapa nem estatísticas.
- Visão, corrida e duelo não entram no mapa. Do exercício do dia, só a primeira resposta conta.
- Final jogado até o fim vira cartão e volta em Hoje e em Finais, contra o Stockfish. Fica fora da revisão de tática, que é por lance certo.

## Resumo

Os dois critérios foram cumpridos: todas as linhas passam pelo código e pelo motor, e os 19 finais foram conferidos na tabela exata. Além do plano da fase, entraram os recursos do plano pago do Chess.com que não pedem servidor.

**Fica para depois:**

- Partidas entre pessoas, clubes, torneios e turmas, que pedem contas e servidor.
- Teste em um celular de verdade.
