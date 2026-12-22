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
- Direção visual navegável em `docs/direcoes/index.html`, com seis temas, claro e escuro.

O serviço Maia ainda não carrega modelo. Ele só responde que está no ar.

## Como testar

1. `pnpm install`
2. `pnpm subir` e abrir http://localhost:5180. Precisa do Docker aberto.
3. `pnpm verificar`
4. `pnpm exec playwright install chromium` na primeira vez, depois `pnpm test:tela`
5. Abrir `docs/direcoes/index.html` com dois cliques

## Direção visual

1. A, B e C: recusadas.
2. D, Familiar, e E, Moderna: a D foi aceita como base, com pedido de mais personalidade e de temas.
3. Versão atual, `docs/direcoes/app.html`: organização da D, objetivo acima do tabuleiro no celular, peão professor, marcha até a promoção, azulejos por área e seis temas. As regras estão em `DESIGN.md`.

Os testes de tela cobrem só a versão atual. As rodadas anteriores ficam na pasta como registro.

A partida das amostras é de exemplo: abertura fixa e o resto jogado por Stockfish 19 lite contra ele mesmo, limitado a 1320. As classes dos lances vêm de avaliação real do motor, na profundidade 12 a 14. As duas linhas de plano foram conferidas lance a lance. A precisão, só na primeira rodada, usa a fórmula do Lichess.

## Pendente

- Aprovação da direção visual.
- Nas amostras, o mapa de habilidades tem dados inventados para mostrar a tela, e o rótulo "Dados de exemplo" fica visível.
- A integração contínua está escrita e só roda depois que o repositório for para o GitHub.
- Tokens em `packages/ui`, depois da aprovação.
