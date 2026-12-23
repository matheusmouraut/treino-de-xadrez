# Mestres: medidas e validação

Feito em 23/12/2026 com `data/mestres.ts` e `packages/motores/calibracao/estilos.ts`.

## De onde vêm as partidas

- **Mestres:** arquivos por jogador do [PGN Mentor](https://www.pgnmentor.com/files.html), de download grátis e sem nada escrito sobre redistribuir. Ficam fora do Git. No app entram só médias, contagens e começos de partida de até 12 meios-lances que se repetem em pelo menos 4 partidas.
- **Amadores:** o começo de novembro de 2026 da [base do Lichess](https://database.lichess.org/), CC0. São 2.000 partidas por faixa, entre jogadores com até 200 pontos de diferença.
- Vera Menchik não tem coleção na fonte. A ficha dela fica sem números.

## O que se mede

Onze contagens no tabuleiro, sem motor: trocas, damas fora cedo, material a menos por mais de três lances, roque grande, roques opostos, avanço de peões contra o rei, xeques, lances no campo do rival, par de bispos, chegada ao final e duração. Entram até 1.000 partidas por mestre, com 15 lances ou mais.

## As medidas distinguem os mestres?

O perfil saiu de 80% das partidas. As outras 20% foram comparadas com os 15 perfis.

| Mestre | Lugar do próprio perfil | Entre os três primeiros com só 20 partidas |
|---|---|---|
| Morphy | 1 | 100% |
| Steinitz | 1 | 91% |
| Capablanca | 1 | 87% |
| Karpov | 1 | 82% |
| Nimzowitsch | 1 | 81% |
| Alekhine | 1 | 80% |
| Fischer | 1 | 72% |
| Mequinho | 1 | 72% |
| Kasparov | 1 | 62% |
| Tal | 1 | 61% |
| Judit Polgár | 1 | 61% |
| Botvinnik | 1 | 57% |
| Petrosian | 2 | 62% |
| Spassky | 3 | 47% |
| Lasker | 6 | 19% |

Pelo acaso, a última coluna daria 20%. **Doze passaram.** Petrosian, Spassky e Lasker mostram as medidas com um aviso e não entram em "Encontre seu estilo".

Parte da diferença é da época e dos rivais, não só da pessoa: ninguém joga hoje como em 1858.

## Dá para o bot escolher lances como o mestre?

Não do jeito que tentamos. Em 21 mil posições, medimos quanto cada mestre prefere ataque, trocas e avanços de peão além do que o Maia já prevê, e conferimos em 20% separadas.

- Só Capablanca ficou em primeiro com o próprio ajuste. Um acerto em 15 é o que o acaso daria.
- Em 12 dos 15, o ajuste previu pior que um ajuste comum a todos.

Por isso os bots dos mestres perderam o estilo que era posto à mão. Eles jogam as aberturas com a frequência real de cada um e, depois, como alguém da força escolhida. O app diz isso. Um modelo treinado por jogador (nível B da especificação) pede GPU e fica para depois.

## Limites de "Encontre seu estilo"

A pessoa é comparada com jogadores da faixa dela, e o que se cruza com os mestres é a direção da diferença. A tabela acima mede mestre contra mestre. Com amadores, ninguém sabe quem é a resposta certa, então isso não foi validado. A tela trata como sugestão de estudo e mostra o que há em comum.
