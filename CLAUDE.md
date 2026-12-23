# Treino de Xadrez

App de xadrez em português para quem quer evoluir, com qualquer nível: jogar, entender cada lance, memorizar e estudar. O centro é o mapa do que cada pessoa sabe, não o rating. O nome é provisório e fica só em `config/app.json`.

**Fase atual:** 8, em `docs/fases/fase-8.md`. A partida por link está no ar. A conta espera um Gmail criado para o app: só planos grátis. As Fases 1 e 2 terminaram em 22/12/2026, e da 3 à 7 em 23/12/2026. O dono pediu para seguir sem parar entre elas.

## Comandos

| Comando | O que faz |
|---|---|
| `pnpm install` | Instala as dependências (Node 24, pnpm 11) |
| `pnpm subir` | Sobe web, API, Maia e banco no Docker em http://localhost:5180 |
| `pnpm descer` | Para os contêineres. Os dados do banco ficam |
| `pnpm dev` | Web e API com recarga automática, sem Docker |
| `pnpm verificar` | Lint, tipos e testes em paralelo |
| `pnpm test:tela` | Playwright contra a versão final, com os motores de verdade. As capturas vão para `capturas/` |
| `pnpm test:servidor` | Partidas por link e contas contra o Supabase local. Antes, `supabase start`. Aceita `servidor` ou `telas` para rodar só uma parte |
| `node supabase/nuvem.mjs` | Aplica banco, configuração e função no Supabase da nuvem. Só com o pedido do dono |
| `pnpm --filter motores calibrar` | Torneio entre os bots. Leva cerca de 20 minutos |

`pnpm subir` e `pnpm dev` usam a mesma porta. Para rodar os dois, defina `PORTA_WEB` no `.env`.

O serviço Maia tem ambiente próprio: em `services/maia`, crie a `.venv`, instale o que está no `pyproject.toml` e rode `pytest` e `ruff check .`.

## Estrutura

```
config/app.json     nome do app
apps/web            interface (React, Vite)
apps/api            Fastify
services/maia       FastAPI, previsão de lances humanos
packages/core       regras, rating, classificação, detectores. Sem React, rede ou navegador
packages/motores    Maia e Stockfish no navegador, modelo convertido e calibração
packages/srs        cartões e agendamento com FSRS
packages/content    personagens, aberturas, exercícios, aulas e livros
packages/ui         temas, peças, peão professor, azulejos, fontes
supabase/           banco, regras de acesso e função das partidas entre pessoas
data/               scripts de importação e tradução dos livros, nunca os arquivos baixados
docs/direcoes       amostras das direções visuais, sem relação com o código do app
prototipo/          versão antiga, só para consulta e fora do git
```

## Regras que mais importam

- Uma fase por vez. Plano em `docs/fases/fase-N.md` antes, resumo depois, e parar.
- O que não funciona não aparece na tela.
- Não inventar dado. Tudo tem fonte registrada.
- O texto do professor só cita casa, peça e lance que existem nos fatos detectados.
- Uma partida ou leitura nunca muda sozinha o mapa de habilidades. "Ainda não sei" é estado válido.
- Plano oferecido na partida é conferido pelo motor e espera quando há ameaça.
- Componente não usa cor fixa: tudo vem dos valores do tema.
- Dica não entrega o lance: pergunta, tema, peça e só então o lance.
- Em partida contra pessoas, a ajuda é bloqueada no servidor.
- Conferir versão e licença antes de instalar e atualizar `LICENSES.md`.
- Texto de interface em português direto, sem travessão e sem elogio automático.
- Commits pequenos, em português.

## Documentos

- [Especificação](docs/especificacao.md)
- [Design](DESIGN.md)
- [Pesquisa](docs/pesquisa.md)
- [Dúvidas e recomendações](docs/duvidas.md)
- [Decisões](docs/decisoes.md)
- [Calibração dos bots](docs/calibracao.md)
- [Medidas dos mestres](docs/mestres.md)
- [Fase 0](docs/fases/fase-0.md)
- [Fase 1](docs/fases/fase-1.md)
- [Fase 2](docs/fases/fase-2.md)
- [Fase 3](docs/fases/fase-3.md)
- [Fase 4](docs/fases/fase-4.md)
- [Fase 5](docs/fases/fase-5.md)
- [Fase 6](docs/fases/fase-6.md)
- [Fase 7](docs/fases/fase-7.md)
- [Fase 8](docs/fases/fase-8.md)
- [Boas práticas](BOAS-PRATICAS.md)
- [Licenças](LICENSES.md)
