Scripts de importação. Os arquivos baixados ficam em `data/baixados`, fora do Git. Cada importador registra origem, data, versão e licença.

## Livros

`node data/livros/importar.ts` lê a pasta de cada livro em `data/livros`, confere direitos, posições e lances, e grava o resultado em `packages/content/src/livros`. A ficha de direitos fica em `data/livros/catalogo.yaml`. Sem ela completa, o importador recusa.

- `notas.txt`: pontos em que a análise moderna discorda do autor.
- `piora.txt`: lances que o Stockfish reprova, gerado por `packages/motores/calibracao/livro.ts` e `piora.ts`.
