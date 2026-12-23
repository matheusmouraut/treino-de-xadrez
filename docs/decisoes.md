# Decisões

## 22/12/2026, Fase 0

| Decisão | Motivo | Alternativa descartada |
|---|---|---|
| Regras com `chessops` | Cobre Chess960 e variantes, previstas na seção 4.4. Faz o perft de 4 milhões de posições em cerca de 1,3 s nesta máquina | `chess.js`, que obrigaria a trocar de biblioteca quando chegassem as variantes |
| TypeScript 6.0.3 | O `typescript-eslint` ainda não aceita o 7 | TypeScript 7.1 sem lint de tipos |
| API roda TypeScript direto no Node 24 | Dispensa compilação e ferramenta extra | `tsx` ou etapa de build |
| nginx entrega a web e repassa `/api` | Mesma origem, sem CORS | Vite em modo de desenvolvimento dentro do contêiner |
| Banco e Maia sem porta publicada | Esta máquina já tem outros projetos com PostgreSQL | Publicar a 5432 |
| Web na porta 5180, só em `127.0.0.1` | Evita conflito com outros projetos Vite e exposição na rede | 5173 |
| `packages/srs`, `content` e `ui` só com `README.md` | Não há código para elas na Fase 0 | Pacotes vazios com configuração |
| PWA fica para a Fase 1 | Só faz sentido com algo para usar offline | Instalar o plugin agora |
| Tela inicial sem identidade, com a situação dos serviços | A direção visual ainda não foi escolhida | Antecipar uma das direções |
| `BOAS-PRATICAS.md` copiado de `C:\PROJECTS`, com a Parte 6 | A especificação manda usar a versão do usuário e acrescentar o que falta | Escrever outro do zero |
| Amostras em HTML puro | Abrem com dois cliques e não viram dívida no app | Páginas em `apps/web` |

## 22/12/2026, revisão da Fase 0

| Decisão | Motivo | Alternativa descartada |
|---|---|---|
| Licença AGPL-3.0 | Confirmada pelo dono do projeto | Código fechado |
| Mapa por habilidade no centro, rating em segundo plano | Pedido do dono do projeto. Um número só esconde o que a pessoa não sabe | Um rating geral, ou trilhas por faixa de rating |
| Leitura e partida isolada não mudam o estado do mapa | Desempenho no momento não é prova de aprendizado (ver `docs/pesquisa.md`) | Atualizar a cada atividade |
| Plano da partida conferido pelo motor e suspenso quando há ameaça | Nas linhas de teste, seguir o plano sem olhar ...h6 custou cerca de 40 pontos de chance | Lista fixa de passos por abertura |
| `docs/especificacao.md` passa a ser o documento vivo | O prompt original fica como registro | Editar o prompt |
| Direções D e E no lugar de A, B e C | As três primeiras foram recusadas. O pedido é algo próximo do Chess.com, melhor e diferenciado | Ajustar as antigas |
| Estrutura familiar, sem cores, peças, textos nem nomes do Chess.com | A especificação proíbe copiar a identidade | Reproduzir a tela deles |
| Identidade com peão professor, marcha, oito casas e azulejos | A D parecia genérica. Cada elemento novo tem função e vem do próprio xadrez | Só trocar cores e fonte |
| Temas definidos por poucos valores, com o resto calculado | Permite criar tema sem mexer em componente e testar contraste em todos | Uma folha de estilo por tema |

## 22/12/2026, Fase 1

| Decisão | Motivo | Alternativa descartada |
|---|---|---|
| Maia-3 roda no navegador, em ONNX | Joga sem internet e sem custo de servidor. Cerca de 40 ms por lance neste computador | Serviço em Python para cada lance |
| Modelo convertido fica no repositório (10 MB) | `pnpm subir` funciona sem instalar o PyTorch. `services/maia/converter.py` gera o mesmo arquivo byte a byte | Baixar e converter na instalação |
| O Maia recebe as 8 últimas posições reais | É assim que ele foi treinado | Só a posição atual |
| Stockfish limitado acima de 2000 | O Maia mede menos do que o rótulo nessa faixa. Ver `docs/calibracao.md` | Maia em toda a escala |
| Rating do bot corrigido pelo torneio | O rating pedido ao Maia não corresponde à força medida | Mostrar o número de entrada do modelo |
| Bot não desiste | Quem está aprendendo precisa praticar a conversão da vantagem | Desistir em posição perdida |
| Empate automático em 3 repetições e 50 lances | Evita partida sem fim contra o bot | Exigir pedido, como em torneio |
| Cancelar antes do segundo meio-lance não conta | Tocar errado na escolha não é derrota | Contar sempre |
| Força em Glicko-2 por ritmo, só para escolher adversário | O centro é o mapa de habilidades. O Perfil mostra um intervalo, não um número | Rating em destaque |
| Partida livre não muda a força | Voltar lances invalida o resultado como medida | Contar com desconto |
| Rotas pelo `#` do endereço e estado em módulo próprio | São cinco telas. Dispensa duas bibliotecas | React Router e zustand |
| Motores em cache próprio, baixados na primeira partida | São cerca de 27 MB. A primeira tela carrega com 630 KB | Baixar tudo ao instalar |
| Sons sintetizados | Nenhum arquivo nem licença a conferir | Pacote de sons |
| Repositório público e site no GitHub Pages | Pedido do dono. O Pages só funciona com repositório público no plano atual. O histórico foi refeito antes, sem e-mail pessoal e sem o protótipo | Hospedar em outro lugar |
| Importação direto do navegador, sem passar por servidor | O site publicado não tem servidor, e o nome de usuário só vai para o site escolhido | Buscar pela API do app |
| Planos e comentários por regras, sem modelo de linguagem | Funciona sem internet, custa zero e cada frase é conferida | Texto gerado por IA |
| Exercícios em um arquivo por faixa de rating | Abre só o que a pessoa precisa, e o que já abriu fica sem internet | Banco no servidor, que o site publicado não tem |
| Finais julgados pela tabela pública do Lichess, e pelo Stockfish sem internet | A tabela é exata. O motor às vezes vê vantagem pequena em final ganho | Só o motor |
| Testes de tela contra a versão final | O modo sem internet só existe nela | Servidor de desenvolvimento |
| Uma só tela de aula para tema, mate, abertura, final e plano | Aprende-se a usar uma vez. O texto de cada lance sai dos fatos detectados ou de nota escrita e testada | Uma tela para cada assunto |
| Exemplos de plano conferidos pelo Stockfish em teste | Dois dos doze primeiros ensinavam lance que perdia 12 e 22 pontos de chance | Confiar no exemplo escrito à mão |
| Listas com tabuleiro pequeno e filete, no lugar de cartões | A posição identifica a abertura mais rápido que o texto. A grade de cartões iguais contrariava o `DESIGN.md` | Ícone em cada cartão |
| Mestres com foto real, crédito e aviso | Pedido do dono, sem imagem gerada. O bot imita aberturas e estilo e não fala pela pessoa: nenhuma frase é atribuída a ela | Retrato desenhado ou gerado |
| Ciclo com 5 voltas e meta de 70% do tempo da volta anterior | A meta sai da própria pessoa. São pontos de partida nossos, a ajustar com uso real | Meta fixa igual para todos |
| Meta do ciclo pede tempo e pelo menos os mesmos acertos | Correr e errar mais não é aprender | Só o tempo |
| Buracos do repertório saem das linhas do app e das partidas da pessoa | São fatos conferíveis. Frequência de fora exige uma fonte com licença, ainda não escolhida | Estatística geral sem fonte |
| Um repertório tem uma resposta por posição: abertura que conflita troca de lugar com a antiga | Decorar duas respostas para a mesma posição atrapalha a memória | Aceitar todas |
| Só a primeira volta do ciclo conta no mapa e na força em tática | Depois dela a pessoa já viu a resposta: mede memória, não a habilidade | Contar todas |
| Cores das classes de lance seguem a convenção dos sites de xadrez, com tons próprios | Pedido do dono em 23/12/2026. Quem já joga reconhece na hora. O contraste é testado nos 12 temas | Três tons próprios, bom, neutro e ruim |
| Todo lance tem explicação, montada por regras a partir da posição | O professor só falava em erro ou ameaça. Cada frase é um fato conferido no tabuleiro, e um teste passa por mais de 1.500 lances | Texto gerado por IA |
| O professor não mostra a continuação de um lance bom, nem como aproveitar o erro do rival | Seria entregar o lance da vez | Mostrar a linha do motor |
| No celular, a fala tem quatro linhas fixas, e "Explicar" abre o resto | O tabuleiro e os botões não se movem | Texto que cresce |
| Aula de teoria termina com uma pergunta respondida no tabuleiro | Ler não basta. As respostas aceitas são conferidas pelo Stockfish em teste. Fazer a aula não muda o mapa | Múltipla escolha |
| Linha própria convive com as do app, e lance ruim avisa sem bloquear | Quem monta a linha decide. O aviso mostra o que o motor viu | Impedir de guardar |
| Final jogado vira cartão próprio, fora da revisão de tática | A revisão pede um lance certo. Um final se joga até o fim, contra o Stockfish | Misturar os dois |
| Partidas comentadas com lances conferidos na Wikipédia, em versão fixa, e comentários nossos | Lances e datas são fatos. A pergunta só entra onde o Stockfish vê um lance melhor com folga | Baixar base de partidas sem licença clara |
| Recursos do plano pago do Chess.com entram no app, menos os que pedem servidor | Pedido do dono em 23/12/2026. Partidas entre pessoas, clubes e torneios esperam a fase com contas | Esperar a Fase 5 |
| Exercício do dia sai do calendário, sem servidor | Todo aparelho chega à mesma posição e funciona sem internet depois do primeiro uso | Sortear em cada aparelho |
| Rival do duelo é personagem inventado, com a tela dizendo que é simulado | A chance de acerto segue a curva do Elo. Simular tática de mestre real seria inventar dado | Mestres como rivais |
| Explorador mostra a frequência de 180 mil partidas do Lichess, em três faixas de rating, ao lado das partidas da pessoa | A base é CC0 e a conta se repete com `data/explorador.ts`. Vai pronta no app e funciona sem internet | API do explorador, que exige login; estatística sem licença |
| No Chess960, bots do Maia rocam com chance fixa de 25% por lance, se o modelo achar que a posição não piora | O Maia não conhece esse roque e nunca rocaria | Usar só o Stockfish, que perde o jeito humano |
| Só serviços com plano grátis | Pedido do dono em 23/12/2026 | Serviço pago de e-mail |
| Código da conta sai de um Gmail criado para o app | Grátis e sem domínio próprio | Resend e parecidos, que pedem domínio |
| Peças sorteadas são o Chess960 completo desde 23/12/2026 | O roque se escreve como rei toma torre só quando o rei ou a torre fogem do lugar comum. Partidas antigas, sem roque, continuam abrindo | Sorteio sem roque, usado antes |
| Na simultânea, o rival pensa quando você chega à mesa | É como em uma simultânea de verdade, e só um motor trabalha por vez | Todos os motores juntos |
| "Bispo ruim" exige dois peões centrais próprios, travados e na cor do bispo | Contar só peões da mesma cor chamava de ruim qualquer bispo na abertura | Contar peões |
| Descoberta e conferência não mudam o mapa | Uma ou duas posições por habilidade são pista. A dificuldade se ajusta até a pessoa errar metade, e isso não é uma nota | Contar como prova |
| Tema da semana sai do que havia até segunda-feira | Trocar todo dia impede de aprender. A pessoa pode trocar quando quiser | Recalcular a cada visita |
| Previsão separada dos estados do mapa | Os estados são cautelosos de propósito, e por isso previam pior que um rating único | Uma conta só |
| "Encontre seu estilo" só depois de medir os mestres | O estilo atual deles é ajuste manual dos bots | Comparar com o ajuste |
| A busca da biblioteca roda no aparelho, sem resposta escrita por IA | O site não tem servidor. Devolve o trecho com obra, seção e página, ou diz que não achou | `pgvector` e resumo gerado |
| Um livro completo antes de vários incompletos | Cada lance do texto precisa ser ligado e conferido | Vários livros só em texto |
| "A análise moderna discorda" só com cálculo longo e folga | Só dois pontos do livro resistiram à conferência com 3 milhões de nós | Avisar a cada diferença do motor |
| Do EPUB e do PDF da pessoa entra só o texto | Script, imagem e estilo de arquivo alheio não rodam no app. O arquivo não sai do aparelho | Mostrar a página original |
| A biblioteca carrega só quando é aberta | Quem só joga não paga pelo tamanho dela | Tudo no pacote inicial |
| Partidas do PGN Mentor só para medir, fora do Git | A fonte não diz que se pode redistribuir. Médias e contagens são fatos | Publicar os arquivos |
| Bots dos mestres sem ajuste de estilo | Nas partidas separadas, o ajuste não aproximou o bot do mestre. Ver `docs/mestres.md` | Manter números postos à mão |
| Repetir o lance do mestre vale os 3 pontos, a não ser que o motor o reprove | O jogo é entender o mestre, e o motor às vezes prefere outro por pouco | Nota só pelo motor |
| Supabase para partidas entre pessoas e contas | Escolha do dono em 23/12/2026. Banco, contas, aviso ao vivo e função em um lugar só, com plano grátis | Servidor próprio |
| Quem aceita um convite entra sem cadastro | A identidade é anônima e vale só naquele navegador. Pedir e-mail faria a outra pessoa desistir | Conta obrigatória |
| Durante a partida com pessoa, toda tela que ajuda fica fechada, não só a análise | Livro e explorador de aberturas também são ajuda de fora | Fechar só o motor |
| Entre duas versões do mesmo registro, fica a que andou mais | Partida terminada não reabre, e revisão feita não se perde. A regra é igual em todo aparelho | A última que chegar |
| Jogar contra desconhecidos é pelo Lichess | Tem gente a qualquer hora e deixa outros apps jogarem, de graça. A API pública do Chess.com é só de leitura | Fila própria |
| Conta escondida até haver serviço de e-mail | O e-mail embutido do Supabase só chega a quem é da equipe do projeto | Mostrar e falhar |
