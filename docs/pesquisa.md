# Pesquisa: medir o que a pessoa sabe e ensinar durante a partida

Consultas de 22/12/2026. A coluna "li" separa o que foi lido no texto ou resumo original do que veio de resultado de busca.

## Medir por habilidade

| Achado | Li | O que muda no app |
|---|---|---|
| O sistema Elo funciona em ensino: cada resposta é uma "partida" entre aluno e exercício. É simples e robusto. Uma função de incerteza no lugar do K fixo dá estimativa rápida no começo e estável depois. Há extensão para várias habilidades. [Pelánek, 2016](https://www.fi.muni.cz/~xpelanek/publications/CAE-elo.pdf) | Original, em parte | Uma estimativa com incerteza por habilidade (7.1) |
| Provas antigas valem menos que as recentes para estimar habilidade. [Pelánek, decaimento e Elo](https://www.fi.muni.cz/~xpelanek/publications/decay-elo.pdf) | Original, em parte | A incerteza cresce sem prática |
| Uma análise recente aponta viés e variância dependente do contexto nas estimativas Elo. [PMC12784335](https://pmc.ncbi.nlm.nih.gov/articles/PMC12784335) | Busca | Conferir previsão contra resultado, sem confiar no número |
| O Teste de Xadrez de Amsterdã mede habilidade com tarefas curtas e tem alta validade contra o Elo. Considerar o tempo de resposta melhora a medida, sobretudo em itens fáceis. [van der Maas e Wagenmakers, 2005](https://dare.uva.nl/id/44227bd6-730b-4f8d-885d-6c7d08d1eebf) | Busca | Descoberta com posições curtas, registrando o tempo |

## Desempenho não é aprendizado

| Achado | Li | O que muda no app |
|---|---|---|
| Ir bem durante o treino pode não significar que se aprendeu, e as pessoas confundem as duas coisas. Aprender é reter e transferir. [Soderstrom e Bjork, 2015](https://pubmed.ncbi.nlm.nih.gov/25910388/) | Busca | Ler ou acertar na hora quase não conta. Acertar dias depois conta muito |
| Em 54 turmas de matemática, prática misturada rendeu 61% contra 38% em prova surpresa um mês depois. [Rohrer e outros, 2020](https://ies.ed.gov/ncee/wwc/Study/88770) | Busca | Temas misturados e provas sem aviso |
| Outro estudo achou efeito menor, de 0,28 desvio, e nenhum na prova de fim de ano. [NBER 31853](https://nber.org/system/files/working_papers/w31853/w31853.pdf) | Busca | Medir no próprio app antes de prometer ganho |

## Dicas

| Achado | Li | O que muda no app |
|---|---|---|
| Em 999 alunos de matemática, pedir dica cedo demais e passar por ela sem ler se associam a menos aprendizado, mais ainda em quem sabe menos. É associação, não prova de causa. [LAK 2026](https://www.cs.cmu.edu/afs/cs.cmu.edu/Web/People/bmclaren/pubs/AnEtAl-RevisitingTheHintButton-LAK2026.pdf) | Resumo original | Pergunta antes da resposta, peso menor para acerto com dica |
| Restringir a ajuda também pode atrapalhar, e ver a resposta pode servir de exemplo resolvido. [Shih, Koedinger e Scheines, 2008](https://www.cmu.edu/dietrich/philosophy/docs/scheines/Shih_Koedinger_Scheines_2008_EDM.pdf) | Busca | Nunca bloquear a dica, só convidar a tentar |

## Saber para onde ir na partida

| Achado | Li | O que muda no app |
|---|---|---|
| Na teoria dos modelos de memória, posições típicas dão acesso a planos e lances. Dar uma descrição geral antes da posição ajuda mais que depois. [Gobet, 1998](https://bura.brunel.ac.uk/bitstream/2438/815/1/FullText.pdf) | Original, em parte | Catálogo por estrutura, com a ideia antes do lance |
| Treinadores recomendam partir da estrutura de peões, achar rupturas, melhorar a pior peça e manter um plano curto, de três a cinco lances, que caiba em uma frase. [TheChessWorld](https://thechessworld.com/articles/middle-game/7-middlegame-ideas-find-a-plan/), [Chess.com](https://www.chess.com/blog/KGSam2k25/the-middlegame-a-complete-guide-for-intermediate-players) | Busca. É opinião de prática, não estudo | Cartão com um objetivo e passos curtos |
| Planos conhecidos da estrutura Carlsbad: ataque de minoria com b4 e b5, ruptura em e4 e jogo na ala do rei. [Lichess](https://lichess.org/ublog/6ZFdHRC1/redirect), [ChessBase](https://en.chessbase.com/post/understanding-before-moving-96-queen-s-gambit-declined-3) | Busca | Primeira estrutura do catálogo, usada nas amostras |

**Teste próprio.** Levei os dois planos da Carlsbad ao Stockfish 19 lite a partir da mesma posição. Seguidos sem olhar o adversário, os dois perdem o bispo depois de ...h6, com queda de cerca de 40 pontos de chance. Com pausa para responder à ameaça, os dois chegam ao fim com a posição equilibrada. Por isso o plano espera quando há ameaça.

## Chess.com: o que manter e o que evitar

Usuários reclamam no fórum que a revisão ficou [cheia e com menos informação](https://www.chess.com/forum/view/site-feedback/new-interface-feedback), que o balão do professor [toma espaço demais](https://www.chess.com/forum/view/site-feedback/2-changes-to-review-that-bug-me), que perderam o tentar de novo e que não conseguem desligar o professor. São relatos soltos, alguns de 2024, e não medem quantos usuários pensam assim.

## O que não encontrei

- Estudo sólido dos erros por fase da partida em jogadores de 1200. Só relatos e amostras pequenas. O app deve medir isso em cada usuário.
- Estudo que compare ensino de planos por estrutura com outros métodos no xadrez.
- Valores prontos para os pesos do mapa. Os números da seção 7.1 são ponto de partida nosso e precisam de calibração.
