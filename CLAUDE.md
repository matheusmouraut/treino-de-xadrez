# Treino de Xadrez

App de xadrez em português para um jogador de rating por volta de 1200: jogar, entender cada lance, memorizar e estudar. O nome é provisório e fica só em `config/app.json`.

**Fase atual:** 0 (base), aguardando a escolha da direção visual e a confirmação da licença. Não adiantar fases.

## Comandos

| Comando | O que faz |
|---|---|
| `pnpm install` | Instala as dependências (Node 24, pnpm 11) |
| `pnpm subir` | Sobe web, API, Maia e banco no Docker em http://localhost:5180 |
| `pnpm descer` | Para os contêineres. Os dados do banco ficam |
| `pnpm dev` | Web e API com recarga automática, sem Docker |
| `pnpm verificar` | Lint, tipos e testes em paralelo |
| `pnpm test:tela` | Playwright. As capturas vão para `capturas/` |

`pnpm subir` e `pnpm dev` usam a mesma porta. Para rodar os dois, defina `PORTA_WEB` no `.env`.

O serviço Maia tem ambiente próprio: em `services/maia`, crie a `.venv`, instale o que está no `pyproject.toml` e rode `pytest` e `ruff check .`.

## Estrutura

```
config/app.json     nome do app
apps/web            interface (React, Vite)
apps/api            Fastify
services/maia       FastAPI, previsão de lances humanos
packages/core       regras, rating, classificação, detectores. Sem React, rede ou navegador
packages/srs        cartões e agendamento (Fase 3)
packages/content    aberturas, finais, táticas, currículo (Fase 1 em diante)
packages/ui         tokens e componentes, depois da escolha da direção
data/               scripts de importação, nunca os arquivos baixados
docs/direcoes       amostras das três direções visuais, sem relação com o código do app
prototipo/          versão antiga, só para consulta
```

## Regras que mais importam

- Uma fase por vez. Plano em `docs/fases/fase-N.md` antes, resumo depois, e parar.
- O que não funciona não aparece na tela.
- Não inventar dado. Tudo tem fonte registrada.
- O texto do professor só cita casa, peça e lance que existem nos fatos detectados.
- Dica não entrega o lance: pergunta, tema, peça e só então o lance.
- Em partida contra pessoas, a ajuda é bloqueada no servidor.
- Conferir versão e licença antes de instalar e atualizar `LICENSES.md`.
- Texto de interface em português direto, sem travessão e sem elogio automático.
- Commits pequenos, em português.

## Documentos

- [Especificação](docs/especificacao.md)
- [Dúvidas e recomendações](docs/duvidas.md)
- [Decisões](docs/decisoes.md)
- [Fase 0](docs/fases/fase-0.md)
- [Boas práticas](BOAS-PRATICAS.md)
- [Licenças](LICENSES.md)
