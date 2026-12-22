# Dúvidas que afetam as Fases 0 e 1

Fontes consultadas em 22/12/2026.

## Preciso da sua resposta

**Direção visual.** A D foi aceita como base, com pedido de mais identidade e de temas. A nova versão está em `docs/direcoes/app.html` e espera aprovação.

## Respondidas em 22/12/2026

- **Licença:** AGPL-3.0 confirmada.
- **Rating:** o app não parte de um rating. Ele pergunta, analisa partidas anteriores se houver e continua avaliando por habilidade. Ver seções 7.1 a 7.3 da especificação.

## Contradições, com a saída que recomendo

| Ponto | Contradição | Recomendação |
|---|---|---|
| Maia no servidor e bot offline | A seção 2 põe o Maia em um serviço Python. A mesma seção pede partida contra bot sem internet, e de 600 a 2200 o bot é o Maia | Converter o modelo de 5M para ONNX e rodar no navegador. Medir tamanho e tempo por lance no celular no começo da Fase 1. Se não servir, o Maia fica online e o Stockfish assume offline, com aviso |
| Maia na Fase 1 | A tabela de fases cita só Stockfish e "bots calibrados". A seção 4.2 exige Maia abaixo de 2200 | Incluir o Maia-3 de 5M na Fase 1. Sem ele, não há bot adequado para 1200 |
| Bots abaixo de 1320 com Stockfish | `UCI_Elo` vai de 1320 a 3190 | Não afeta o plano: Stockfish só entra acima de 2200. Afeta a reserva offline, que não chega ao nível de 1200 |
| Bots abaixo de 600 | "Maia no mínimo da faixa mais limitações" depende de o modelo ser confiável ali | Os bots de 400 e 500 só saem se a calibração confirmar a força. Caso contrário, a faixa começa em 600 |
| Calibração "ancorada em bots de força conhecida" | Não há âncora definida, e ratings entre bots não equivalem a rating humano | Ancorar no Stockfish com `UCI_Elo` acima de 1320 e no próprio Maia na faixa treinada. Publicar a margem de erro e manter "rating estimado" |
| "Tela que não funciona não aparece" e cinco destinos na barra | Na Fase 1 só Jogar existe | A barra mostra só os destinos prontos e cresce a cada fase |
| Direções em "telas reais" na Fase 0 | O app ainda não tem essas telas | As amostras ficam em `docs/direcoes`, fora do app |
| Peças do protótipo | A especificação sugere as peças em SVG do `index.html`, mas a origem delas não está registrada | Usar as peças originais desenhadas para as amostras |

## Itens [conferir]

| Item | O que encontrei | Efeito |
|---|---|---|
| Faixa validada do Maia-3 | O treino divide as partidas do Lichess em faixas de 100 pontos entre 600 e 2600, com uma faixa extra em cada ponta. O artigo avalia com partidas de blitz do Lichess. Fonte: [arXiv 2605.19091](https://arxiv.org/abs/2605.19091) | O uso de 600 a 2200 está dentro da faixa treinada |
| Licença dos pesos do Maia-3 | O repositório é AGPL-3.0. O [cartão do modelo de 5M](https://huggingface.co/UofTCSSLab/Maia3-5M) diz para ver o repositório quanto à licença de código e pesos | Tratar os pesos como AGPL-3.0. Compatível com a licença proposta |
| Ritmos e regras da Board API do Lichess | Só afeta a Fase 8. A documentação confirma um pedido por vez e espera de um minuto em erro 429 | Conferir os ritmos no começo da Fase 8 |

## Versões que mudaram em relação à especificação

- **`chessground` 9.2** é o pacote antigo. O atual é `@lichess-org/chessground` 10.5.0, também GPL-3.0-or-later. Usar o novo na Fase 1.
- **TypeScript 7.1** já saiu, mas o `typescript-eslint` aceita só versões abaixo de 6.1. Ficamos no 6.0.3.
