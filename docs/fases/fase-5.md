# Fase 5: plano e diagnóstico

Começou e terminou em 23/12/2026.

## Pronto quando

1. O plano muda conforme os erros reais.
2. A previsão de acerto do mapa é melhor que a de um rating único.

## Entregas

| Entrega | Situação |
|---|---|
| Descoberta: posições escolhidas para reduzir a maior dúvida, em partes se a pessoa quiser | Pronta |
| Prioridade por tema: custo nas partidas, distância de "Firme", pré-requisito, incômodo declarado e esquecimento | Pronta |
| Tema da semana, com motivo, trilha de estudo e troca pela pessoa | Pronta |
| Plano do dia de 15, 30 ou 60 minutos seguindo o tema da semana | Pronta |
| Conferência mensal com posições novas, comparada com a anterior | Pronta |
| Relatório de 30 dias, com o que mudou e quanto o mapa acertou | Pronta |

## Regras que o código garante

- A sondagem não muda o mapa. Duas posições por habilidade são pista, não conclusão.
- O tema da semana não troca no meio da semana, a não ser por escolha da pessoa ou por uma sondagem nova.
- Toda recomendação traz o motivo.
- "Subiu" ou "desceu" só aparece quando a diferença passa da margem das duas medidas.

## Fora desta fase

- Trecho de livro no tema da semana: Fase 6.
- Aberturas, planos e uso do tempo na descoberta: dependem de partida, não de posição isolada.
- Encontre seu estilo: Fase 7. Os perfis atuais dos mestres são ajustes manuais dos bots, não medidas das partidas deles. Comparar alguém com eles seria inventar dado.

## Resumo

1. **O plano muda com os erros: cumprido.** Testes no código e na tela mostram que o tema segue o tipo de erro das partidas, e que a base vem antes.
2. **Previsão melhor que a de um rating único: cumprido só em jogadores simulados.** Os números estão em `docs/calibracao.md`. Com pessoas, falta uso: o relatório de cada uma faz a conta a partir de 20 previsões e avisa se o mapa perder.

**Corrigido no caminho:** o mapa do Perfil lia só partidas e ignorava os treinos. O "Hoje" já contava os dois.
