# Fase 6: biblioteca

Começou e terminou em 23/12/2026.

## Pronto quando

1. *Chess Fundamentals*, de Capablanca, está inteiro e navegável, com cada lance ligado ao tabuleiro.
2. Trinta perguntas de teste, em português, acham o trecho certo.

## Entregas

| Entrega | Situação |
|---|---|
| Catálogo com direitos: o importador recusa livro sem autor, morte, tradutor, edição, origem e situação no Brasil e nos EUA | Pronta |
| Notação descritiva (`Kt - K B 3`) lida e convertida para algébrica, com a original visível | Pronta |
| Diagramas recriados em posição e conferidos pelos lances do próprio livro. Falta a conferência por uma pessoa | Pronta |
| Leitor com tabuleiro, marcação, anotação, cartão de revisão e volta de onde parou | Pronta |
| Tradução própria para português, com o original a um toque | Pronta |
| Conferência das linhas pelo motor, com a nota "a análise moderna discorda" | Pronta |
| Busca por texto, tema e posição, sempre com obra e capítulo | Pronta |
| Enciclopédia com os conceitos do app e trechos do livro | Pronta |
| Trecho de livro no tema da semana e na revisão | Pronta |
| Minha biblioteca: PGN, EPUB e PDF da pessoa, só neste aparelho | Pronta |

## Decisões

- **A busca roda no aparelho.** O site não tem servidor. No lugar do `pgvector`, um dicionário de termos e sinônimos de xadrez em português liga a pergunta ao trecho.
- **Sem resposta escrita por IA.** A busca devolve trechos, com fonte. Sem trecho que sustente, diz que não achou.
- **Um livro bem feito antes de seis pela metade.** Os outros do catálogo entram depois, pelo mesmo importador.

## Resumo

1. **Livro inteiro e navegável: cumprido.** São 48 seções. Cada lance que o texto cita leva o tabuleiro à posição, e a notação original aparece junto.
2. **Trinta perguntas: cumprido, com ressalva.** As 41 do teste passam, mas a busca foi ajustada olhando para elas. Em 12 perguntas inéditas, feitas depois do último ajuste, 8 trouxeram a seção certa entre as três primeiras. Esse é o número que vale para quem usa.

**O que o motor achou:** 93 lances das linhas do livro perdem bastante segundo o Stockfish. Quase todos são erros que o próprio livro aponta. Em só dois pontos a análise moderna discorda do autor, e o leitor avisa nos dois.

## O que falta conferir

- Tradução e diagramas não passaram por revisão de uma pessoa que jogue xadrez. O sumário do livro diz isso.
- No EPUB e no PDF da pessoa vem só o texto: os lances não se ligam ao tabuleiro. PDF feito de imagem não abre, e a tela avisa.
- Os outros livros do catálogo entram pelo mesmo importador.
