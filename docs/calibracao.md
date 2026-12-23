# Calibração dos bots

Medida em 22/12/2026, em um computador. O app mostra "rating estimado" porque **estes números não equivalem a rating humano**: a régua é o Stockfish, não pessoas.

## Método

- Torneio de computador contra computador, com o mesmo código que escolhe o lance no app (`packages/motores/calibracao`).
- Os três primeiros lances de cada lado são sorteados pelo Maia, para o mesmo confronto não repetir a partida.
- Âncoras: Stockfish 19 com `UCI_Elo` de 1320, 1600, 1900 e 2200. A escala é ajustada para que o erro médio das quatro seja zero.
- Força por máxima verossimilhança, com empate valendo meio ponto. O intervalo é de 95%, por reamostragem das partidas.

## Resultado

"Antes" pedia ao Maia o próprio rating anunciado, com 1600 partidas. "Depois" usa a tabela de correção de `packages/core/src/bot.ts`, com 960 partidas novas.

| Quem | Antes | Depois | Intervalo | Partidas |
|---|---|---|---|---|
| Bot 400 | 682 | 437 | 205 a 604 | 48 |
| Bot 500 | 826 | 481 | 245 a 631 | 72 |
| Bot 600 | 942 | 510 | 286 a 655 | 96 |
| Bot 800 | 1185 | 737 | 522 a 869 | 96 |
| Bot 1000 | 1381 | 1066 | 921 a 1204 | 96 |
| Bot 1200 | 1469 | 1216 | 1106 a 1305 | 120 |
| Âncora 1320 | 1365 | 1318 | 1236 a 1382 | 96 |
| Bot 1400 | 1526 | 1374 | 1282 a 1446 | 144 |
| Bot 1600 | 1605 | 1674 | 1578 a 1749 | 120 |
| Âncora 1600 | 1739 | 1688 | 1610 a 1740 | 144 |
| Bot 1800 | 1671 | 1753 | 1666 a 1815 | 144 |
| Âncora 1900 | 1856 | 1878 | 1832 a 1933 | 144 |
| Bot 2000 | 1768 | 2062 | 1974 a 2152 | 120 |
| Âncora 2200 | 2059 | 2136 | 2079 a 2282 | 144 |
| Bot 2200 | 1733 | 2255 | 2167 a 2407 | 96 |
| Bot 2300 | 2059 | 2276 | 2188 a 2432 | 120 |
| Bot 2500 | 2286 | 2466 | 2366 a 2641 | 72 |
| Bot 2800 | 2640 | 2988 | 2793 a 3503 | 48 |

Nenhuma das partidas dos torneios completos teve lance ilegal: a partida para com erro se isso acontecer.

## O que mudou por causa disto

- **A escala era comprimida.** O bot de 400 jogava perto de 700 e o de 2200, perto de 1700. A tabela corrige o pedido ao Maia.
- **O Maia vai até 2000, não 2200.** Mesmo com temperatura baixa e rating de entrada de 2600, ele mediu cerca de 2040. Acima de 2000 joga o Stockfish limitado, o que difere da seção 4.2 da especificação.
- **Busca com teto de 1,5 s.** Sem ele, o bot de 2800 levava até 4,8 s em algumas posições neste computador.

## Limites

- **400, 500 e 600 quase não se distinguem.** Os intervalos se sobrepõem. Abaixo de 600, trate como uma faixa só.
- **2800 tem margem larga**, porque quase não perdeu. Em celular lento o teto de busca pode deixar os níveis mais altos um pouco mais fracos.
- Diferenças de até uns 100 pontos cabem no erro da medida.
- Falta comparar com pessoas. As partidas sérias dos usuários podem fazer isso depois.

## Personagens

Doze personagens contra o bot neutro do mesmo rating, 480 partidas. Com 40 partidas por confronto, de 14 a 26 pontos ainda cabe no acaso. O estilo muda o jeito de jogar, sem mudar a força de forma visível.

| Personagem | Rating | Pontos |
|---|---|---|
| Tico | 600 | 17,5 de 40 |
| Celeste | 700 | 20 de 40 |
| Juca | 900 | 20 de 40 |
| Iara | 1000 | 18 de 40 |
| Otávio | 1100 | 19,5 de 40 |
| Dalva | 1200 | 24,5 de 40 |
| Raul | 1300 | 17,5 de 40 |
| Milton | 1500 | 18 de 40 |
| Yasmin | 1600 | 21,5 de 40 |
| Cássia | 1700 | 15,5 de 40 |
| Ivo | 1800 | 19 de 40 |
| Lourdes | 1900 | 16 de 40 |

## Repetir

`pnpm --filter motores calibrar 24 calibracao/resultado.json escala` leva cerca de 12 minutos. Não rode outra coisa pesada junto. Troque `escala` por `personagens` para o segundo torneio.

## Previsão do mapa de habilidades

Medida em 23/12/2026, com **jogadores simulados, não pessoas**: 150 por linha, cada um com 25 partidas. Antes de cada prova, o mapa e um rating único dizem a chance de acerto. O número é o erro quadrático médio: menor é melhor, e chutar 50% dá 0,250.

| Diferença entre as habilidades da pessoa | Mapa | Rating único |
|---|---|---|
| Nenhuma | 0,241 | 0,232 |
| Pequena | 0,228 | 0,229 |
| Média | 0,211 | 0,232 |
| Grande | 0,194 | 0,239 |

O mapa ganha quando a pessoa é boa em umas coisas e ruim em outras, e perde pouco quando ela é igual em tudo.

## Descoberta

Em 400 jogadores simulados, o erro médio do nível caiu de 292 pontos (só o palpite) para 89. A faixa mostrada, que promete 80%, conteve o nível real em 77%. Repetida sem mudança de nível, a conferência disse "mudou" em 19% das vezes, o esperado para essa faixa.
