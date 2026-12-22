# Fase 0: base

## Plano

1. Ler a especificação e o protótipo, conferir versões e licenças.
2. Registrar contradições e itens [conferir] em `docs/duvidas.md`.
3. Montar o repositório: web, API, serviço Maia, banco, testes e integração contínua.
4. Produzir três direções visuais navegáveis, com Hoje, Jogar e Revisão.
5. Parar para a escolha da direção e a confirmação da licença.

## O que funciona

- `pnpm subir` constrói e sobe web, API, Maia e banco. A tela inicial mostra a situação de cada serviço.
- `packages/core` tem as regras, validadas por perft até profundidade 4 em seis posições, e a notação em português.
- Duas direções visuais novas em `docs/direcoes/index.html`, com claro e escuro.

O serviço Maia ainda não carrega modelo. Ele só responde que está no ar.

## Como testar

1. `pnpm install`
2. `pnpm subir` e abrir http://localhost:5180. Precisa do Docker aberto.
3. `pnpm verificar`
4. `pnpm exec playwright install chromium` na primeira vez, depois `pnpm test:tela`
5. Abrir `docs/direcoes/index.html` com dois cliques

## Direções visuais

A primeira rodada (A, B e C) foi recusada. A segunda parte do que é familiar no Chess.com.

| | D. Familiar | E. Moderna |
|---|---|---|
| Organização | Navegação ao lado, tabuleiro grande, professor em balão, painel à direita | Objetivo acima do tabuleiro no celular e à esquerda no computador |
| Aparência | Grafite, azul-ardósia e âmbar, botões que afundam, peças torneadas | Clara, ameixa e coral, cantos amplos, peças geométricas |
| Tema padrão | Escuro | Claro |
| Ponto forte | Quem vem do Chess.com não precisa reaprender nada | O plano da partida é a primeira coisa que se lê |
| Risco | Parecer mais um app do gênero | Exige se acostumar com o objetivo em destaque |

As duas têm quatro telas: Hoje, Jogar com escolha de plano, Revisão e o mapa de habilidades em Perfil.

O que as duas fazem diferente do Chess.com, a partir de queixas em fóruns de lá (ver `docs/pesquisa.md`): o professor pode ser silenciado, o texto tem espaço reservado e não empurra o tabuleiro, e tentar de novo está sempre à mão.

**Recomendação: D como base,** com o objetivo acima do tabuleiro no celular, como na E.

A partida das amostras é de exemplo: abertura fixa e o resto jogado por Stockfish 19 lite contra ele mesmo, limitado a 1320. As classes dos lances vêm de avaliação real do motor, na profundidade 12 a 14. As duas linhas de plano foram conferidas lance a lance. A precisão, só na primeira rodada, usa a fórmula do Lichess.

## Pendente

- Escolha da direção visual.
- Nas amostras, o mapa de habilidades tem dados inventados para mostrar a tela, e o rótulo "Dados de exemplo" fica visível.
- A integração contínua está escrita e só roda depois que o repositório for para o GitHub.
- `DESIGN.md` e os tokens em `packages/ui`, depois da escolha.
