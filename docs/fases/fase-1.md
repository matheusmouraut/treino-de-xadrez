# Fase 1: tabuleiro e bots

Começou em 22/12/2026, depois da aprovação do visual.

## Pronto quando

1. 50 partidas automáticas terminam sem lance ilegal.
2. O relatório de calibração está em `docs/calibracao.md`.
3. A resposta ao toque leva até 50 ms com o processador limitado para imitar um Android intermediário.

## Plano

1. **Núcleo (`packages/core`):** partida, fim de jogo, relógio, PGN, entrada de lance por texto, codificação do Maia, escolha de lance do bot, tempo de resposta, força de jogo em Glicko-2 e tipos de evento.
2. **Conteúdo (`packages/content`):** 24 personagens originais e repertório de aberturas, com cada linha validada por código.
3. **Visual (`packages/ui`):** valores dos seis temas, peças, peão professor, azulejos e botões, a partir de `docs/direcoes/app.html`.
4. **Motores no aparelho:** Maia-3 de 5M em ONNX e Stockfish lite, cada um em um Web Worker.
5. **App:** conversa inicial, escolha de adversário, partida, partidas salvas, perfil e aparência. Dados em IndexedDB. Instalável e jogável sem internet.
6. **Calibração:** torneio entre os bots, com o Stockfish limitado como âncora.
7. **Testes:** unidade, tela, contraste nos temas, sem internet e tempo de toque.

## O que fica para depois

- Comentário, dica, plano e análise da partida: Fase 2. Os botões não aparecem.
- Partida com professor, com vantagem, às cegas e Chess960.
- Hoje, Treinar e Estudar: a barra só mostra Jogar e Perfil.
- Mapa de habilidades: a Fase 1 só guarda partidas, tempo por lance e respostas, que a Fase 2 usa como prova.

## Resultado, em 22/12/2026

| Critério | Resultado |
|---|---|
| 50 partidas sem lance ilegal | Mais de 3 mil partidas entre bots, nenhuma com lance ilegal |
| Relatório de calibração | `docs/calibracao.md` |
| Toque em até 50 ms | Até 37 ms com o processador seis vezes mais lento. **O primeiro toque da sessão passa disso**, de 34 a 101 ms |

No ar em https://matheusmouraut.github.io/treino-de-xadrez/ e, com `pnpm subir`, em http://localhost:5180.

## Pendente

- Medir o toque e o tempo do bot em um celular de verdade.
- A conversa inicial ainda não pergunta quais aberturas a pessoa joga. Entra com o repertório, na Fase 4.
- O site publicado não tem API nem banco no servidor. Nada na Fase 1 precisa deles.
