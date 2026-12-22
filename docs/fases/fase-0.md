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
- Três direções visuais em `docs/direcoes/index.html`, com claro e escuro.

O serviço Maia ainda não carrega modelo. Ele só responde que está no ar.

## Como testar

1. `pnpm install`
2. `pnpm subir` e abrir http://localhost:5180. Precisa do Docker aberto.
3. `pnpm verificar`
4. `pnpm exec playwright install chromium` na primeira vez, depois `pnpm test:tela`
5. Abrir `docs/direcoes/index.html` com dois cliques

## Direções visuais

| | A. Planilha | B. Relógio | C. Caixa de peças |
|---|---|---|---|
| Material | Planilha de anotação em três vias | Relógio analógico de torneio | Caixa de madeira forrada de feltro |
| O que é só dela | A cor da folha diz quem fala: branca é você, amarela é o professor, rosa é a revisão | O plano do dia é um mostrador, com o tempo de cada etapa em arco | Cada etapa ocupa um compartimento do tamanho do tempo dela |
| Peças | Torneadas, em traço | Geométricas | Torneadas, em tom de madeira |
| Ponto forte | O papel do texto fica claro sem rótulo | A tela Hoje se lê em um segundo | A mais acolhedora, com cara de clube |
| Risco | O amarelo e o rosa pesam em uso longo | O mostrador ocupa meia tela no celular | Madeira e feltro cansam se passarem para todas as telas |

**Recomendação: B.** A especificação pede que Hoje responda "o que faço agora?", e o mostrador faz isso com a própria forma. Dá para levar para a B a ideia da A de separar por cor a fala do professor.

A partida das amostras é de exemplo: abertura fixa e o resto jogado por Stockfish 19 lite contra ele mesmo, limitado a 1320. As classes dos lances vêm de avaliação real do motor, na profundidade 13 ou 14. A precisão usa a fórmula do Lichess, ainda sem decisão para o app.

## Pendente

- Escolha da direção visual e confirmação da licença.
- Plataforma e ritmo do rating 1200.
- A integração contínua está escrita e só roda depois que o repositório for para o GitHub.
- `DESIGN.md` e os tokens em `packages/ui`, depois da escolha.
