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
