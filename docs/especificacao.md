# Especificação

Documento vivo. Começou como cópia de `PROMPT-SUPER-APP-XADREZ.md` e, quando os dois divergem, vale este. Mudanças em 22/12/2026: seções 5.6 e 7.1 a 7.3 novas, aparência e temas na 10; ajustes em 1, 4.2, 4.4, 11 e 12. Base em `docs/pesquisa.md`.

## 1. Seu papel e o objetivo

Você vai construir um aplicativo de xadrez completo, em português do Brasil, para quem quer evoluir de verdade, com qualquer nível. O app descobre o que cada pessoa sabe e se ajusta a ela. O nome provisório é **Treino de Xadrez**. Deixe o nome em um único arquivo de configuração, porque ele vai mudar.

O app reúne quatro coisas que hoje ficam espalhadas em produtos diferentes:

1. **Jogar** contra bots com rating, contra simulações de grandes mestres e contra pessoas.
2. **Entender** cada lance, do usuário e do adversário, com explicações corretas e úteis.
3. **Memorizar** aberturas, táticas e finais com repetição espaçada.
4. **Estudar** com uma biblioteca de livros ligada ao tabuleiro.

O diferencial é a ligação entre as partes: um erro na partida vira exercício, o exercício aponta para o trecho do livro, o trecho vira cartão de revisão, e a revisão entra no plano do dia.

### Regras de trabalho

- Trabalhe **uma fase por vez** e pare no fim de cada uma com um resumo curto: o que funciona, como testar, o que ficou pendente.
- No começo de cada fase, escreva o plano em `docs/fases/fase-N.md`.
- Não crie botão, aba ou tela que ainda não funcione. O que não existe não aparece.
- Não invente dado: rating, estatística, biografia, citação, partida ou trecho de livro sempre têm fonte registrada.
- Confira a versão e a licença atuais de cada dependência antes de instalar. As versões citadas aqui são de dezembro de 2026.
- Itens marcados com **[conferir]** precisam ser verificados na fonte oficial antes de implementar.
- Pergunte antes de qualquer decisão cara de desfazer. No resto, escolha, registre em `docs/decisoes.md` e siga.
- Faça commits pequenos, com mensagens em português.

### Ponto de partida

A pasta `prototipo/` tem uma versão que já funciona, em JavaScript puro. Aproveite as ideias e os dados, e reescreva o código na nova arquitetura:

| Arquivo | O que aproveitar |
|---|---|
| `app.js` | Detectores de fatos (`facts`), avaliação de lances (`judge`), dicas por conceito (`concept`), livro de aberturas do bot, linhas comentadas em português, cálculo de rating |
| `engine.js` | Motor pequeno, validado por perft. Serve como reserva se o Stockfish não carregar |
| `puzzles.js` | 620 exercícios do Lichess (CC0) para desenvolvimento |
| `index.html` | Referência de fluxo no celular e das peças em SVG |

Decisões do usuário que o protótipo já reflete e que continuam valendo: jogo por rating, explicação em cada lance do adversário, comentário em cada lance do usuário voltado para melhoria (nunca comentar por comentar), dica por conceito sem entregar o lance.

---

## 2. Arquitetura

### Stack padrão

| Camada | Escolha | Observação |
|---|---|---|
| Web | React, TypeScript estrito, Vite, PWA instalável | O celular é o aparelho principal |
| Regras | `chess.js` 1.4 (BSD-2) ou `chessops` 0.15 (GPL-3) | `chessops` se precisar de variantes |
| Tabuleiro | `chessground` 9.2 (GPL-3) | É o tabuleiro do Lichess. Alternativa permissiva: `react-chessboard` 5.12 (MIT) |
| Motor | `stockfish` 19 no npm (GPL-3), versão *lite single-threaded* em Web Worker | Cerca de 1,7 MB e dispensa isolamento de origem. A versão completa tem cerca de 94 MB: só no servidor |
| Lances humanos | Maia-3 (AGPL-3) | Modelos de 5M, 23M e 79M parâmetros. Comece pelo de 5M |
| Repetição | `ts-fsrs` 6 (MIT) | Algoritmo FSRS |
| Dados locais | Dexie sobre IndexedDB | Treino funciona sem internet |
| API | Node com Fastify e WebSocket | |
| Banco | PostgreSQL com `pgvector` | Busca nos livros |
| Serviço Python | FastAPI com Maia e tarefas pesadas | Processo separado |
| Ambiente | Docker Compose, um comando para subir tudo | |

Organize como monorepo:

```
apps/web            interface
apps/api            contas, sincronização, partidas ao vivo
services/maia       previsão de lances humanos e mestres
packages/core       regras, rating, classificação de lances, detectores de fatos
packages/srs        cartões e agendamento
packages/content    aberturas, finais, táticas, currículo (arquivos versionados)
packages/ui         componentes e tokens
data/               scripts de importação; nunca os arquivos baixados
docs/               especificação, decisões, licenças
```

`packages/core` não pode depender de React, de rede nem do navegador. Ele concentra a lógica que mais precisa de testes.

### Licença do projeto

`chessground` e Stockfish são GPL-3 e Maia-3 é AGPL-3. O padrão deste projeto é publicar o código sob **AGPL-3.0**, o que resolve a compatibilidade e continua permitindo cobrar pelo serviço. Crie `LICENSES.md` com cada dependência, modelo, conjunto de dados, fonte tipográfica e jogo de peças.

Se o dono do projeto decidir por código fechado, pare e refaça esta seção antes de escrever código: será preciso trocar o tabuleiro, tirar o Maia-3 e pedir orientação jurídica sobre o Stockfish.

### Funciona sem internet

Partida contra bot, táticas já baixadas, revisão do dia, aberturas e finais básicos precisam funcionar offline. A sincronização é por evento (`partida terminada`, `cartão revisado`), nunca sobrescrevendo o estado inteiro.

---

## 3. Fontes de dados

| Fonte | Conteúdo | Licença e cuidado |
|---|---|---|
| [database.lichess.org](https://database.lichess.org/) | 6,2 milhões de exercícios com rating e temas; 418 milhões de posições avaliadas; partidas | CC0 |
| [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) | Cerca de 3.900 nomes de aberturas com código ECO e lances | CC0 |
| API do explorador, `explorer.lichess.org` | Estatísticas de mestres e de jogadores | Hoje exige token OAuth. Um pedido por vez; em erro 429, esperar. O serviço já ficou fora do ar em 2026: use cache e tenha base própria |
| API de finais, `tablebase.lichess.ovh` | Resultado exato com até 7 peças | Mesmos cuidados. Guarde localmente as tabelas Syzygy de 3 a 5 peças |
| [PGN Mentor](https://www.pgnmentor.com/files.html) e [TWIC](https://theweekinchess.com/twic) | Partidas de mestres por jogador e por semana | Não achei licença aberta clara. Uso pessoal; antes de publicar o app, conferir os termos |
| [Project Gutenberg, assunto Chess](https://www.gutenberg.org/ebooks/subject/1677) | Livros antigos | Domínio público nos EUA. No Brasil, ver a seção 9 |

Regras de importação:

- Cada importador roda por comando, é repetível e registra origem, data, versão e licença.
- Exercícios: comece com 50 mil, equilibrados por faixa de rating e tema, com popularidade acima de 85 e mais de 500 jogadas. O restante entra sob demanda.
- Traduza os temas do Lichess para português em um único arquivo de termos, revisado e usado no app inteiro.

---

## 4. Jogar

### 4.1 Tabuleiro

É a peça mais usada do app. Precisa estar impecável antes de qualquer outra coisa.

- Mover por toque em dois tempos ou arrastando, com peça ampliada sob o dedo.
- Casas possíveis, último lance, xeque, pré-lance, promoção, girar.
- Setas e círculos coloridos (botão direito no computador; modo de anotação no celular).
- Confirmação de lance opcional, coordenadas, notação em português (R, D, T, B, C) ou figuras.
- Temas de tabuleiro e peças, sons, vibração, peças capturadas e vantagem material.
- Teclado completo e leitor de tela: anúncio de cada lance e entrada por texto (`Cf3`).
- Meta: resposta ao toque em até 50 ms em um Android intermediário.

### 4.2 Bots por rating

- Faixa de 400 a 2800, de 100 em 100, mais o modo **Automático**, que acompanha a força de jogo estimada (seção 7.1). Essa força serve só para escolher adversário. O que estudar vem do mapa de habilidades.
- De 600 a 2200: Maia-3 com o rating escolhido. **[conferir]** a faixa em que o modelo foi validado. Sorteie entre os lances previstos conforme a probabilidade; não escolha sempre o mais provável, senão o bot repete partidas.
- Abaixo de 600: Maia no mínimo da faixa, mais limitações humanas simples (não ver ameaças de dois lances, trocar peças cedo).
- Acima de 2200: Stockfish com `UCI_LimitStrength` e `UCI_Elo`.
- **Não** simule fraqueza cortando a profundidade do Stockfish. O resultado é um bot que joga como mestre e de repente entrega a dama.
- Cada bot usa repertório de aberturas compatível com o nível e varia de uma partida para outra.
- Tempo de resposta humano: rápido na teoria e em recapturas, mais longo em posições difíceis.
- Crie 24 personagens originais: nome, faixa de rating, estilo (atacante, sólido, posicional, especialista em armadilhas, bom de finais), repertório e ponto fraco. Nada copiado de outras plataformas.
- **Calibração obrigatória:** rode torneios entre os bots, calcule o Elo relativo, ancore em bots de força conhecida e grave o relatório em `docs/calibracao.md`. A interface chama o número de "rating estimado".

### 4.3 Grandes mestres simulados

O usuário quer enfrentar mestres que joguem como eles jogavam, com o rating deles ou com um rating menor.

O que a pesquisa mostra, para calibrar a expectativa: um [estudo de 2026](https://arxiv.org/pdf/2605.11893) ajustou o Maia-2 a 16 jogadores de elite, entre eles Capablanca, Tal, Fischer, Karpov e Kasparov. O acerto do lance exato quase não mudou (de 45,0% para 45,5%), mas a distribuição das escolhas ficou mais parecida com a de cada jogador. Ou seja: dá para imitar tendências, não recriar a pessoa. A interface deve dizer "simulação baseada em partidas públicas".

Implemente em três níveis e entregue o primeiro antes de tentar os outros:

**Nível A, sem treinar modelo**

1. Monte o livro de aberturas do mestre a partir das partidas dele, por cor, com frequências reais.
2. Calcule o perfil de estilo comparado à média dos mestres: trocas por partida, sacrifícios, avanços de peão contra o rei, lado do roque, duração das partidas, simplificação com vantagem, atividade do rei no final, par de bispos, estruturas de peões preferidas.
3. A cada posição, gere candidatos com Maia (rating alvo) e Stockfish MultiPV e escolha por:

```
pontuacao(l) = ln P_maia(l | rating) + a * afinidade_estilo(l) + b * livro_do_mestre(l) - c * max(0, perda(l) - tolerancia(rating))
```

4. Sorteie entre os melhores com temperatura baixa. Ajuste `a`, `b` e `c` por mestre em partidas separadas das que geraram o perfil.

**Nível B, com ajuste fino:** [Maia4All](https://github.com/CSSLab/maia4all), que adapta o Maia-2 a um jogador com poucas partidas, ou vetor por jogador como no estudo acima. Exige GPU. **[conferir]** a licença dos pesos.

**Nível C, validação:** separe 20% das partidas de cada mestre e compare acerto do lance, distribuição de estilo e frequência de aberturas contra o Maia comum. Só publique o mestre que ficar mais parecido com ele mesmo do que com os outros. Registre em `docs/mestres.md`.

Cada mestre tem dois modos:

- **No auge:** força próxima do rating histórico. Para quem jogou antes de 1970, quando a FIDE adotou o Elo, mostre "estimativa retroativa" e a fonte.
- **No seu nível:** mesmo repertório e estilo, com a força do rating escolhido. É o modo recomendado para aprender.

Primeira leva: Morphy, Steinitz, Lasker, Capablanca, Alekhine, Nimzowitsch, Rubinstein, Tal, Petrosian, Fischer, Karpov e Kasparov. Depois: Botvinnik, Smyslov, Spassky, Korchnoi, Anand, Kramnik, Judit Polgár, Carlsen e o brasileiro Mequinho.

Cada ficha traz biografia curta com fonte, repertório, 10 partidas-modelo comentadas, "o que aprender com ele" e as posições típicas para treinar.

**Nome e imagem:** não use fotos, assinatura, voz nem frases inventadas, e não dê a entender que a pessoa apoia o app. Use ilustrações originais que não sejam retratos. Se o app virar produto comercial, o uso do nome, sobretudo de pessoas vivas, precisa passar por advogado. Deixe cada mestre atrás de uma chave para desligar.

### 4.4 Modos

- Partida livre, com rating próprio por ritmo: bala, blitz, rápida, clássica, sem relógio.
- **Com professor:** objetivo e plano da partida (seção 5.6), comentário a cada lance, voltar lance, dica por conceito. Não vale rating.
- **Séria:** sem ajuda, vale rating, análise só no fim.
- A partir de uma posição, de uma abertura, de um final ou de um lance de partida-modelo.
- Partida com vantagem (sem dama, sem torre, tempo menor).
- Às cegas, com tabuleiro oculto por etapas.
- Chess960 e, depois, outras variantes.

### 4.5 Pessoas

- Partida por link com amigos, com relógio no servidor, reconexão, oferta de empate, revanche e chat opcional.
- Um app novo não tem gente suficiente para parear. Integre a conta do **Lichess** por OAuth e a Board API para jogar com pessoas reais sem sair do app. **[conferir]** os ritmos permitidos e as regras de uso.
- Em qualquer partida contra pessoas, motor, dica, explorador, livros e professor ficam **bloqueados no servidor**, não só escondidos na tela.

---

## 5. Entender: análise e professor

### 5.1 Classificação de lances

Trabalhe com chance de vitória, não com centipeões puros: perder um peão em posição igual pesa mais do que em posição ganha.

```
chance(cp) = 50 + 50 * (2 / (1 + exp(-0.00368208 * cp)) - 1)
```

Perda = chance antes menos chance depois, do ponto de vista de quem jogou. Limites iniciais, na mesma lógica que o [Chess.com publica](https://support.chess.com/en/articles/8572705-how-are-moves-classified-what-is-a-blunder-or-brilliant-etc):

| Classe | Perda de chance |
|---|---|
| Melhor | 0 |
| Excelente | até 2 pontos |
| Bom | 2 a 5 |
| Impreciso | 5 a 10 |
| Erro | 10 a 20 |
| Erro grave | acima de 20 |
| Teoria | está no livro de aberturas |
| Genial | sacrifício correto que é o melhor lance, em posição não ganha |
| Único | o único lance que mantém o resultado |
| Chance perdida | não puniu o erro do adversário |

Ajuste a exigência ao rating: o que é "difícil de achar" para 1200 não é para 2000. O Maia ajuda nisso, porque estima quantas pessoas daquele nível fariam o lance.

### 5.2 Professor

Este é o coração do app. Regras:

1. **Fatos primeiro.** O código detecta fatos verificáveis: peça solta, garfo, cravada, espeto, ataque descoberto, raio X, sobrecarga, desvio, atração, rei exposto, casa fraca, peão isolado, dobrado, atrasado, passado, coluna aberta, maioria, bispo ruim, posto avançado, desenvolvimento, ruptura de peões, transição para final.
2. **Texto depois.** Um modelo de linguagem pode transformar os fatos em frase, mas recebe só os fatos e as linhas do motor. Ele não analisa a posição por conta própria.
3. **Validação automática.** Toda casa, peça e lance citados no texto precisam existir nos fatos enviados. Se falhar, usa o texto de modelo fixo.
4. **Sem comentário vazio.** Se não houver nada útil, mostre só a classe do lance.
5. **Um ponto por lance**, o que mais ajuda naquele nível. O resto fica em "ver mais".
6. **Não entrega a resposta.** Primeiro a pergunta, depois o tema, depois a peça, por último o lance.
7. O app funciona inteiro sem modelo de linguagem configurado.

Para cada **lance do usuário**: o que ele muda, o que deixou passar e qual hábito evitaria o erro.
Para cada **lance do adversário**: a ideia, a ameaça e o que observar. Quando o bot erra, avisa que há uma chance e deixa o usuário procurar.

Permita perguntar sobre a posição ("por que não posso tomar?"). A resposta executa o lance no motor, extrai os fatos e explica.

### 5.3 Revisão da partida

- Gráfico de vantagem, precisão, nome da abertura, momento em que saiu da teoria.
- No máximo cinco momentos decisivos por partida. Em cada um o usuário tenta de novo antes de ver a resposta.
- Resumo com uma única lição principal.
- Botões: transformar em cartão, treinar o tema, jogar a partir daqui, ver o trecho do livro.
- Importar do Chess.com e do Lichess por usuário, ou por PGN. Aceitar só partidas terminadas.

### 5.4 Análise livre

Árvore de variantes com comentários e símbolos, motor com várias linhas, explorador de aberturas, tabela de finais, editor de posição, importar e exportar PGN e FEN, compartilhar por link, estudos com capítulos.

### 5.5 Diagnóstico

Relatório a partir das últimas 100 partidas: desempenho por abertura, fase, cor, ritmo e hora do dia; tempo gasto por fase; temas táticos que perde; vantagens não convertidas; finais mal jogados. Compare com jogadores do mesmo nível somente quando houver dado real para isso.

O relatório termina em um plano, não em gráficos.

---

### 5.6 Plano e objetivos durante a partida

Responde à dúvida "não sei para onde ir". O professor trabalha em três prazos:

| Prazo | Pergunta | Quando aparece |
|---|---|---|
| Este lance | O que mudou? Há ameaça, peça solta, xeque ou captura? | Todo lance, em silêncio. Só fala se houver algo |
| Próximos 3 a 6 lances | Qual é o objetivo e o próximo passo? | Cartão fixo com o objetivo atual |
| Fase da partida | Onde jogar e com que estrutura? | Só nos momentos de virada |

**Momentos de virada:** fim do desenvolvimento, mudança na estrutura de peões, troca de damas, entrada no final, ganho ou perda de material e plano concluído. Fora deles, o professor não pede plano novo.

**Como o objetivo é escolhido**

1. O código identifica fase, estrutura de peões, segurança dos reis, pior peça de cada lado, colunas, casas fracas, maiorias e rupturas possíveis.
2. Um catálogo de planos por estrutura propõe até três ideias. Cada plano tem condições, passos, casas e sinais de que deixou de valer.
3. O motor testa os passos na posição real. Plano que perde mais de 5 pontos de chance não é oferecido.
4. O usuário escolhe, ou responde "ainda não sei" e recebe a comparação entre as ideias. Escolher faz parte do treino.
5. A cada lance do adversário, o plano é testado de novo. Se há ameaça, o cartão muda para "Responda à ameaça primeiro" e o plano espera. Se a posição mudou, o professor diz por que o plano deixou de valer.

**Catálogo inicial:** desenvolvimento e roque; estrutura Carlsbad (ataque de minoria, ruptura em e4, plano das pretas); peão da dama isolado, dos dois lados; peões pendentes; cadeia da Francesa e da Caro-Kann avanço; Eslava e Semi-Eslava; centro fechado da Índia do Rei; Maroczy; Siciliana aberta; Espanhola fechada; Italiana com d3; simétrica com coluna aberta. Além desses, planos gerais: melhorar a pior peça, trocar a peça ruim, atacar o rei preso no centro, dominar a coluna aberta, simplificar com vantagem, complicar com desvantagem, ativar o rei no final e criar peão passado.

**Quando não há plano claro,** o professor conduz uma rotina curta: o que o adversário quer, qual é a minha pior peça, qual é o alvo e qual ruptura existe.

**Ajuda que diminui.** O nível de ajuda é por habilidade, não por rating:

- Base: objetivo, passos e casas no tabuleiro.
- Em construção: objetivo e pergunta. Os passos ficam em "ver mais".
- Firme: silêncio. O professor confere o plano depois da partida.

**Dicas.** Pergunta, tema, peça e lance. A partir da terceira, o app convida o usuário a apontar uma casa antes de seguir, sem bloquear. Dica usada reduz o peso daquele acerto no mapa.

**Depois da partida,** a revisão mostra os planos escolhidos, onde mudaram e se a mudança foi pedida pela posição.

O usuário pode silenciar o professor sem perder o plano. Em partida séria ou contra pessoas, nada disso aparece.

---

## 6. Memorizar

### 6.1 Motor de revisão

Tudo que se decora usa o mesmo sistema de cartões com FSRS: posição, lance esperado, explicação, origem e estado de memória.

- Resposta sempre **no tabuleiro**, nunca por múltipla escolha.
- Tempo de resposta e erro definem a nota automaticamente; o usuário pode corrigir.
- Limites diários de cartões novos e de revisão, com aviso de quanto tempo vai levar.
- Se acumular, o app redistribui os atrasados. Não pune quem ficou uma semana fora.
- Errou duas vezes seguidas: mostra a ideia de novo antes de repetir o lance.

### 6.2 Aberturas

- Explorador com nomes, estatísticas de mestres e de jogadores do nível do usuário, e partidas-modelo.
- **Meu repertório** para brancas e pretas, montado por escolha guiada. Alerta de buracos: "contra 3... Bf5 você não tem resposta".
- Cada lance traz a ideia. Cada linha termina com o plano: onde vão as peças, qual ruptura buscar, qual troca favorece quem.
- Treinos: aprender a linha, revisar por posição, responder a desvios, jogar a abertura contra um bot que só usa respostas comuns no seu nível.
- Priorize linhas pela frequência com que aparecem nas partidas do usuário.
- Conteúdo inicial, compatível com o que ele joga: Gambito da Dama (Recusado, Aceito, Eslava, Semi-Eslava, Tarrasch, Albin, Chigorin), respostas às Índias e à Holandesa; de pretas, Caro-Kann contra e4 e Gambito da Dama Recusado contra d4. Depois, Italiana, Espanhola, Londres, Siciliana, Francesa e armadilhas comuns.

### 6.3 Táticas

- Rating tático próprio (Glicko-2), temas, dificuldade adaptativa, sem repetir exercício recente.
- Modos: normal, por tema, corrida contra o relógio, sequência sem errar, sobrevivência, duelo contra bot, exercício do dia.
- **Ciclos (método Woodpecker):** o mesmo conjunto repetido em ciclos cada vez mais curtos, com tempo e acerto por ciclo.
- **Meus erros:** exercícios criados das próprias partidas.
- **Defesa:** achar a ameaça do adversário antes de jogar. Falta em quase todo app e é o que mais derruba jogador de 1200.
- **Nada para ganhar:** posições sem tática misturadas às outras, para o usuário não jogar sabendo que há um golpe.
- Galeria de padrões de mate para decorar: gaveta, abafado, Anastasia, Boden, árabe, ombreiras, Legal, Lolli, Greco, Damiano, beijo da dama e outros.

### 6.4 Finais

Currículo em ordem, cada unidade com explicação, exemplo, exercício e prova contra defesa perfeita:

1. Mates básicos: dama, duas torres, torre, dois bispos, bispo e cavalo.
2. Rei e peão: regra do quadrado, oposição, casas críticas, triangulação, peão passado distante, ruptura.
3. Torre e peão: Lucena, Philidor, defesa lateral, torre atrás do peão passado, corte do rei.
4. Peças leves: bispos de cores iguais e opostas, bispo contra cavalo, bispo de cor errada.
5. Dama contra peão, dama contra torre.
6. Finais práticos: converter peão a mais, defender com peão a menos.

A tabela de finais julga os lances: manteve a vitória, deixou empatar, perdeu. Cartões de revisão para as posições que todo jogador deve saber de cor.

### 6.5 Visão e cálculo

Coordenadas, cor das casas, trajetos do cavalo, contar atacantes e defensores, seguir lances sem mover as peças, reconstruir posição, calcular até a posição quieta.

### 6.6 Adivinhe o lance

Partidas-modelo em que o usuário joga pelo mestre e pontua pela qualidade do lance, com comentário nos momentos importantes. Filtros por mestre, abertura e tema.

---

## 7. Estudar: mapa de habilidades, currículo e plano do dia

### 7.1 Mapa de habilidades

O objetivo do app é aprender. Rating é um número só e esconde o que importa: duas pessoas com 1200 podem saber coisas opostas. O centro do app é um mapa por habilidade, diferente para cada usuário.

**Áreas:** segurança das peças, tática, cálculo e visão, aberturas, planos de meio-jogo, finais e uso do tempo. Cada área se divide em habilidades pequenas, cerca de 60 no total, com pré-requisitos ("Lucena" depende de "rei e peão").

**O que o app guarda por habilidade:** estimativa, incerteza, provas que a sustentam, data da última prova e estado de memória. "Ainda não sei" é um estado válido e aparece assim na tela.

| O que o usuário fez | Efeito no domínio |
|---|---|
| Leu ou assistiu | Nenhum. Registra contato e agenda uma pergunta |
| Acertou logo depois da aula | Quase nenhum |
| Acertou com dica | Pequeno |
| Acertou sozinho, com temas misturados | Médio |
| Acertou sozinho dias depois | Grande |
| Usou na própria partida, sem aviso | O maior |
| Errou uma vez | Pequeno. O app observa |
| Errou de novo, em outro dia ou contexto | Grande. Entra no treino |

**Regras**

- Uma partida ou uma leitura nunca muda sozinha o estado mostrado. O estado só muda quando a faixa de incerteza inteira passa do limite.
- "Firme" exige pelo menos três acertos sem ajuda em dois dias diferentes, um deles depois de sete dias ou mais e um em exercício misturado ou partida.
- Em partida, só conta a habilidade que teve chance de aparecer. Quem nunca chegou a um final não ganha nem perde nota em finais.
- Erro por falta de tempo conta em uso do tempo, e pesa menos na habilidade.
- Sem prática, a incerteza cresce. O estado vira "Vale revisar", nunca "Você piorou".
- O usuário pode dizer "Já sei isso". O próximo treino traz três posições para confirmar.
- Toda recomendação mostra o motivo e as provas.

**Cálculo.** Uma estimativa no estilo Elo por habilidade, com incerteza que controla o tamanho do ajuste, ligada à área por uma parte compartilhada. Os pesos começam nos valores acima e são ajustados pelo que melhor prevê o próximo acerto do usuário. O relatório compara previsão e resultado em `docs/calibracao.md`. O modelo fica em `packages/core`, sem depender da interface.

**Força de jogo** é uma estimativa separada, em Glicko-2 por ritmo. Serve para escolher adversário e fica em segundo plano na tela.

### 7.2 Como o app conhece o usuário

1. **Conversa inicial, até dois minutos:** objetivo, tempo por semana, experiência, aberturas que joga, o que mais incomoda. Rating de outra plataforma é opcional e vale como pista fraca. Tudo pode ser pulado.
2. **Partidas anteriores, opcional:** importa do Chess.com ou do Lichess e analisa.
3. **Descoberta, cerca de 10 minutos:** posições curtas no tabuleiro, cada uma escolhida para reduzir a maior dúvida, cobrindo todas as áreas. Para quando não aprende mais nada útil. Pode ser dividida em dias.
4. **Durante o uso:** cerca de um em cada seis exercícios testa algo incerto ou antigo, no meio do treino, sem parecer prova.
5. **Conferência mensal:** posições novas de cada área, para saber se o avanço é real ou se o usuário só decorou os exercícios.

### 7.3 O que estudar agora

A prioridade de um tema junta quanto ele custa nas partidas do usuário, quão longe está de "Firme", se os pré-requisitos estão prontos, o objetivo declarado e o risco de esquecer. Tema com muita incerteza recebe teste curto antes de aula. O usuário pode trocar o tema, e o app respeita.

### 7.4 Currículo e plano do dia

- Trilhas por habilidade, com nível próprio em cada uma: a mesma pessoa pode estar no básico em finais e no avançado em tática. Aulas curtas e interativas. Cada aula: uma ideia, dois exemplos, três exercícios.
- Nivelamento conforme a seção 7.2.
- **Plano do dia** com 15, 30 ou 60 minutos. Padrão para 30: 8 de revisão, 12 de tática, 10 de tema da semana ou revisão de partida.
- **Tema da semana** escolhido pelo diagnóstico, com aula, exercícios, partida-modelo e trecho de livro.
- Trilha **Encontre seu estilo:** a partir de pelo menos 20 partidas, compara o usuário aos perfis da seção 4.3 e sugere um mestre para estudar. Mostra as evidências e deixa claro que é sugestão.
- Metas por esforço e domínio de tema, não só por rating.

Por que priorizar treino dirigido: um [estudo de 2026 com 44.213 jogadores](https://www.psychologicalscience.org/journals/psychological-science/09567976261452568/) do Chess.com associou a prática deliberada a uma eficiência de aprendizado 3,61 vezes maior que a de apenas jogar, embora os jogadores gastassem mais de 90% do tempo jogando. É uma associação, não prova de causa.

---

## 8. Biblioteca e base de conhecimento

### 8.1 Leitor

- Texto ao lado do tabuleiro. Tocar em um lance do livro leva o tabuleiro até a posição.
- Converter a notação antiga (`P-Q4`, `Kt-KB3`) para algébrica, com a original visível.
- Diagramas recriados em FEN, conferidos por um humano antes de publicar.
- Marcar, anotar, salvar posição como cartão, continuar de onde parou.
- Tradução própria para português, marcada como tradução do app, com o original a um toque.

### 8.2 Busca com fonte

1. Cada trecho guarda obra, autor, capítulo, página, idioma, situação de direitos, temas e posições (FEN).
2. A busca junta três sinais: texto, significado (`pgvector`) e **posição** (estrutura de peões e material parecidos).
3. Toda resposta cita obra e capítulo e abre o trecho. Sem trecho que sustente, o app diz que não encontrou.
4. Análise antiga é conferida com o motor. Quando estiver errada, mostre a nota "a análise moderna discorda" com a linha.
5. O professor liga erro a trecho. Exemplo: errou um final de rei e peão, abre a passagem de Capablanca sobre o tema.

### 8.3 Enciclopédia

Verbetes próprios, em português, para cada conceito tático, estratégico, de final e de abertura, para jogadores e partidas históricas. Cada verbete tem definição curta, posição interativa, exemplo real, exercícios e obras relacionadas.

---

## 9. Livros: o que pode entrar

No Brasil, a obra fica protegida por 70 anos contados de 1º de janeiro do ano seguinte à morte do autor (Lei 9.610/98, art. 41). A **tradução tem direito próprio**, contado pelo tradutor. Por isso, estar no Project Gutenberg não basta.

Crie `data/livros/catalogo.yaml` com autor, ano de morte, tradutor, edição, origem, situação no Brasil e nos EUA. **O importador recusa livro sem esses campos.**

**Podem entrar primeiro.** Confirme a edição baixada:

| Obra | Autor (morte) | Origem |
|---|---|---|
| Chess Fundamentals | Capablanca (1942) | [Gutenberg 33870](https://www.gutenberg.org/ebooks/33870) |
| The Blue Book of Chess | Staunton (1874) | Gutenberg |
| Chess History and Reminiscences | Bird (1908) | Gutenberg |
| The Exploits and Triumphs of Paul Morphy | Edge (século XIX) | Gutenberg |
| Studies of Chess | Philidor (1795) | Gutenberg |
| Chess Generalship | F. K. Young (1931) | Gutenberg |

**Autor em domínio público no Brasil; falta localizar edição original e verificar tradutor.** Traduza a partir do original:

- Nimzowitsch (1935): *Mein System*, *Die Praxis meines Systems*, *Die Blockade*
- Réti (1929): *Die neuen Ideen im Schachspiel*
- Tarrasch (1934): *Dreihundert Schachpartien*, *Das Schachspiel*
- Emanuel Lasker (1941): *Common Sense in Chess*, *Lehrbuch des Schachspiels*
- Steinitz (1900): *The Modern Chess Instructor*
- Alekhine (1946): *My Best Games 1908-1923*
- Spielmann (1942): *Richtig opfern!*
- Capablanca (1942): *My Chess Career*, *A Primer of Chess*

Algumas dessas, publicadas nos anos 1930, ainda podem estar protegidas nos EUA. Isso importa se o app for distribuído lá.

**Não importar o texto:**

- *Chess Strategy* e *Chess and Checkers*, de **Edward** Lasker. Estão no Gutenberg, mas o autor morreu em 1981. Não confundir com Emanuel.
- Livros modernos: Silman, Dvoretsky, Aagaard, Seirawan, Chernev, Polgár, Yusupov, *The Woodpecker Method* e semelhantes. O app pode ter ficha própria, dizer para que nível servem e indicar onde comprar. Nada de capítulos, resumos que substituam o livro nem coleções de exercícios copiadas.

**Minha biblioteca:** o usuário pode adicionar PDF, EPUB ou PGN que comprou. O arquivo é privado, fica na conta dele, alimenta só as buscas dele e nunca aparece para outros nem entra em treino de modelo.

---

## 10. Experiência e interface

### Estrutura

Cinco destinos no celular, em barra inferior: **Hoje**, **Jogar**, **Treinar**, **Estudar**, **Perfil**. Perfil abre no mapa de habilidades. No computador, barra lateral. Análise abre de qualquer tabuleiro.

**Hoje** responde a uma pergunta: o que faço agora? Traz o plano do dia com tempo estimado, a partida em andamento e a última lição. Sem mural de cartões nem gráficos.

### Tela de jogo no celular

- Tabuleiro na largura total e fixo. Adversário acima, usuário abaixo, com relógio e material.
- Comentário logo abaixo do tabuleiro, visível sem rolar, com até duas linhas e "ver mais".
- Lances em faixa horizontal. Ações na altura do polegar. Desistir e empate ficam no menu, com confirmação.
- Nada muda de lugar quando o texto chega.

### Direção visual

- Identidade própria, partindo do material real do xadrez: madeira, feltro, planilha de anotação, relógio analógico, rolo de torneio. Proponha **três direções** na Fase 0, em telas reais e não em paleta solta, e espere a escolha.
- Não copie marca, cores, peças, sons, textos ou nomes de recursos do Chess.com, do Lichess ou do Chessable.
- Claro e escuro com o mesmo cuidado. Contraste AA. Alvos de toque de 44 px.
- Classe do lance com símbolo e palavra, nunca só por cor.
- Movimento só onde explica algo: a peça que anda, a linha que se abre. Respeite a preferência por menos movimento.

**Direção em avaliação** desde 22/12/2026: base familiar da D, com identidade própria. As regras estão em `DESIGN.md`.

### Aparência e temas

- O usuário escolhe tema de cores, claro, escuro ou igual ao aparelho, cores do tabuleiro e jogo de peças, cada um em separado e com prévia na hora.
- Seis temas de partida: Noite, Azulejo, Barro, Ipê, Jabuticaba e Contraste. Todos liberados, sem trancar atrás de conquista ou pagamento.
- O tema muda também azulejos, professor, marcha e destaques. Não troca só o fundo.
- A escolha funciona offline, sincroniza com a conta e não pisca ao abrir o app.
- Tema novo é um arquivo de valores. O teste de contraste roda em cada tema, claro e escuro, e barra o que não passar.
- Depois, na Fase 9: tema próprio, em que o usuário escolhe a cor e o app ajusta o texto para manter a leitura.

### O que não fazer

Selos com fundo da mesma cor do texto, gradiente roxo, ícones genéricos de biblioteca, cartões iguais em grade, travessão em texto de interface, frases que explicam a própria tela, elogio automático, "Vamos lá!", confete a cada acerto, ofensiva diária que culpa quem faltou, notificação insistente, janela de assinatura no meio do treino.

### Texto

Português brasileiro natural, direto, segunda pessoa. Termos consistentes conforme `packages/content/termos.yaml`. Erros dizem o que houve e o que fazer.

### Estados obrigatórios em toda tela

Vazio, carregando, sem internet, erro, muito conteúdo e tela de 360 px.

---

## 11. Conta, progresso e segurança

- Usar sem conta, com dados no aparelho; criar conta depois sem perder nada.
- Mapa de habilidades como medida principal (seção 7.1). Glicko-2 separado por ritmo e modo contra bots, só para escolher adversário, em segundo plano.
- Conquistas por domínio ("converteu 10 finais de torre"), não por tempo de tela.
- Exportar tudo: partidas em PGN, cartões, anotações e repertório.
- LGPD: consentimento, exportação e exclusão de conta. Coletar só o necessário.
- Validar lances no servidor em partidas entre pessoas. Limite de uso nas rotas caras.
- Chaves e tokens só em variáveis de ambiente. Token do Lichess criptografado.

---

## 12. Fases

| Fase | Entrega | Pronto quando |
|---|---|---|
| **0. Base** | Monorepo, `CLAUDE.md`, `BOAS-PRATICAS.md`, `LICENSES.md`, `docs/decisoes.md`, testes, integração contínua, três direções visuais | Um comando sobe o projeto; o usuário escolheu a direção |
| **1. Tabuleiro e bots** | Tabuleiro completo, Stockfish, Maia, bots calibrados, relógio, partidas salvas, conversa inicial curta, registro de eventos para o mapa, tokens, peças e os seis temas | 50 partidas automáticas sem lance ilegal; relatório de calibração; toque em até 50 ms |
| **2. Professor e revisão** | Fatos, comentários, classificação, momentos decisivos, importação do Chess.com e do Lichess, objetivos e planos (5.6) com desenvolvimento, Carlsbad, peão isolado e planos gerais, primeira versão do mapa | 200 posições de referência com fato esperado; 60 posições de plano com ideia esperada e condição de parada; nenhum plano oferecido perde mais de 5 pontos; o mapa não muda de estado com uma única prova; nenhum comentário cita casa ou lance inexistente |
| **3. Memória** | FSRS, táticas, padrões de mate, ciclos, meus erros | 50 mil exercícios importados; revisão funciona offline |
| **4. Aberturas e finais** | Explorador, repertório, linhas comentadas, restante do catálogo de planos, currículo de finais com tabelas | Todas as linhas validadas por código; finais julgados pela tabela |
| **5. Plano e diagnóstico** | Descoberta completa, trilhas, plano do dia, relatório, conferência mensal | Plano muda conforme erros reais; a previsão de acerto do mapa é melhor que a de um rating único |
| **6. Biblioteca** | Leitor, catálogo com direitos, busca com fonte, enciclopédia, minha biblioteca | *Chess Fundamentals* inteiro navegável; 30 perguntas de teste com fonte correta |
| **7. Grandes mestres** | Nível A para 12 mestres, fichas, adivinhe o lance | Validação publicada em `docs/mestres.md` |
| **8. Pessoas** | Contas, sincronização, partida por link, integração com Lichess | Reconexão testada; ajuda bloqueada no servidor |
| **9. Refinamento** | Desempenho, acessibilidade, variantes, estudos, instalação no celular | Auditoria sem falha grave |

Ao terminar a Fase 2, o app já deve ser melhor para este usuário do que o protótipo. Não adiante fases.

### Testes que não podem faltar

- Perft das regras até profundidade 4 nas posições conhecidas.
- Todo exercício, linha de abertura e final validado por código na importação.
- Conjunto fixo de posições para cada detector, com casos positivos e negativos.
- Testes de tela nos fluxos: jogar, revisar partida, revisar cartões, repertório.
- Capturas em 360, 412, 768 e 1280 px, clara e escura, conferidas a cada fase.

### Conteúdo de `BOAS-PRATICAS.md`

Crie na Fase 0 com as regras das seções 1, 10 e 12: interface, escrita, código, testes e uso do Claude Code. Se já existir uma versão do usuário na pasta, use a dele e acrescente só o que faltar.

### Conteúdo de `CLAUDE.md`

Resumo do projeto em até 80 linhas: comandos, estrutura, regras que mais importam, fase atual e links para `docs/`. Copie esta especificação para `docs/especificacao.md`.

---

## 13. O que cada plataforma ensina

| Plataforma | O que oferece | O que trazer para o app |
|---|---|---|
| [Chess.com](https://www.chess.com/article/view/chesscom-features) | Mais de 100 bots, Game Review com treinador, exercícios, Puzzle Rush, aulas, treino de finais e aberturas, visão, estatísticas, variantes, clubes, eventos | Revisão guiada e variedade de treino, sem limite diário artificial |
| [Chess.com, jogar com o Coach](https://www.chess.com/announcements/view/new-play-coach) | Orientação em cada lance durante a partida | Modo com professor |
| [Lichess](https://lichess.org/features) | Tudo gratuito: análise, estudos, Storm, Racer, Streak, explorador, finais de 7 peças, torneios | Análise livre completa e dados abertos |
| [Lichess Practice](https://lichess.org/practice) | Unidades de mates, táticas, finais de peão e de torre contra o computador | Currículo jogável, que se prova no tabuleiro |
| [Chessable](https://www.fide.com/from-flashcards-to-chessable/) | Livros interativos e repetição espaçada com MoveTrainer | Decorar jogando os lances |
| [Chess Tempo](https://chesstempo.com/) | Mais de 400 mil táticas, 17 mil finais, adivinhar lances de mestres | Finais tirados de partidas reais e adivinhe o lance |
| [Aimchess](https://aimchess.com) | Relatório de pontos fracos e plano diário a partir das partidas | Diagnóstico que vira treino |
| [DecodeChess](https://aicentral.substack.com/p/experience-beats-analysis) | Explica lances em linguagem natural. Crítica relatada: as explicações não se acumulam | Professor com memória do que o usuário erra |
| [Chessiverse](https://chessiverse.com/personaplay) | Mais de mil bots com estilo, repertório e força calibrada | Bots com personalidade e aberturas próprias |
| [Noctie](https://dataconomy.com/tools/noctie/) | Bot de jogo humano com ritmo de resposta natural | Tempo de resposta humano |
| [Maia](https://github.com/CSSLab/maia3) | Prevê o lance que uma pessoa de certo rating faria | Bots por rating e noção de "difícil para o seu nível" |

Onde nenhum deles une tudo: erro na partida, exercício do mesmo tema, trecho de livro, cartão de revisão e plano do dia no mesmo fluxo, em português. Esse é o produto.

---

## 14. Primeira tarefa

Execute somente a **Fase 0**:

1. Leia esta especificação e a pasta `prototipo/`.
2. Liste em `docs/duvidas.md` contradições e itens **[conferir]** que afetam as Fases 0 e 1, já com a sua recomendação.
3. Monte a base do repositório.
4. Produza as três direções visuais em telas navegáveis: Hoje, Jogar com comentário e Revisão da partida.
5. Pare e peça a escolha da direção visual e a confirmação da licença.
