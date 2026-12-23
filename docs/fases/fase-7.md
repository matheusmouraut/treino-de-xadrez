# Fase 7: grandes mestres

Começou e terminou em 23/12/2026.

## Pronto quando

1. Cada mestre tem o estilo medido em partidas reais, e não ajustado à mão.
2. A validação, com 20% das partidas separadas, está em `docs/mestres.md`. O que não passar não é anunciado como estilo do mestre.

## Entregas

| Entrega | Situação |
|---|---|
| Medidas de estilo por partida, iguais para o mestre e para a pessoa | Pronta |
| Perfil de cada mestre comparado à média dos mestres | Pronta |
| Aberturas de cada mestre com as frequências reais | Pronta |
| Validação publicada | Pronta |
| Ficha do mestre: estilo medido, aberturas, partidas e o que aprender | Pronta |
| Adivinhe o lance: partida inteira pelo lado do mestre, com pontos pela qualidade | Pronta |
| Encontre seu estilo, a partir de 20 partidas | Pronta |

## Decisões

- **As partidas só servem para medir.** O PGN Mentor deixa baixar de graça, mas não diz nada sobre redistribuir. Os arquivos ficam neste computador, fora do Git. No app entram só contagens e médias.
- **Amador se compara com amador.** Quem joga por diversão difere de todo mestre em quase tudo. A pessoa é comparada com jogadores do Lichess da faixa dela (base CC0), e o mestre, com os outros mestres. O que se cruza é a direção da diferença.
- **Partida comentada tem fonte aberta.** As de adivinhar o lance são as que o app já tem e as 14 de *Chess Fundamentals*, em domínio público.
- **Sem estilo posto à mão nos bots.** A medida mostrou que ajustar a escolha de lances não aproxima o bot do mestre.

## Resumo

1. **Estilo medido: cumprido para 15 dos 16 mestres.** Falta fonte para Vera Menchik.
2. **Validação publicada: cumprido.** Doze mestres se distinguem dos outros. Imitar a escolha de lances não passou e saiu dos bots. Números em `docs/mestres.md`.

"Adivinhe o lance" tem 21 partidas: 14 comentadas por Capablanca e 7 comentadas por nós.

## Fora desta fase

- Dez partidas comentadas por mestre: só Capablanca passa disso. Faltam fontes abertas para os outros.
- Rubinstein, da lista da especificação, ainda não está no app como adversário.
- Modelo treinado por jogador: pede GPU.
