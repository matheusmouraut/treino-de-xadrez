# Licenças

O código deste projeto está sob **AGPL-3.0-or-later** (texto em `LICENSE`), confirmada pelo dono do projeto em 22/12/2026. Versões e licenças conferidas em 22/12/2026 no npm, no PyPI, no Docker Hub e nos repositórios oficiais.

## Em uso

| Item | Versão | Licença | Onde |
|---|---|---|---|
| chessops | 0.15.2 | GPL-3.0-or-later | `packages/core` |
| react, react-dom | 19.3.1 | MIT | `apps/web` |
| vite | 8.4.5 | MIT | `apps/web` |
| @vitejs/plugin-react | 6.3.1 | MIT | `apps/web` |
| fastify | 5.12.10 | MIT | `apps/api` |
| pg | 8.23.1 | MIT | `apps/api` |
| fastapi | 0.168.4 | MIT | `services/maia` |
| uvicorn | 0.58.0 | BSD-3-Clause | `services/maia` |
| pgvector (imagem com PostgreSQL 18) | 1.0.0 | PostgreSQL License | `compose.yaml` |
| nginx (imagem stable-alpine) | estável | BSD-2-Clause | `Dockerfile` |

### Só no desenvolvimento

| Item | Versão | Licença |
|---|---|---|
| typescript | 6.0.3 | Apache-2.0 |
| vitest | 5.1.2 | MIT |
| @playwright/test | 1.66.1 | Apache-2.0 |
| @axe-core/playwright | 4.14.1 | MPL-2.0 |
| eslint | 10.17.0 | MIT |
| typescript-eslint | 8.76.0 | MIT |
| eslint-plugin-react-hooks | 7.1.1 | MIT |
| prettier | 3.10.3 | MIT |
| @types/* | ver lockfile | MIT |
| pytest | 9.2.0 | MIT |
| httpx | 0.29.0 | BSD-3-Clause |
| ruff | 0.17.8 | MIT |

As dependências indiretas do npm usam MIT, Apache-2.0, ISC, BSD, MPL-2.0, BlueOak-1.0.0 e CC-BY-4.0. Para listar: `pnpm licenses list`.

## Amostras visuais (`docs/direcoes`)

| Item | Licença | Origem |
|---|---|---|
| Barlow e Barlow Semi Condensed | OFL-1.1 | https://github.com/jpt/barlow |
| Kalam | OFL-1.1 | Indian Type Foundry |
| Jost | OFL-1.1 | https://github.com/indestructible-type/Jost |
| Besley | OFL-1.1 | https://github.com/indestructible-type |
| Hanken Grotesk | OFL-1.1 | https://github.com/marcologous/hanken-grotesk |
| Figtree | OFL-1.1 | https://github.com/erikdkennedy/figtree |
| Darker Grotesque | OFL-1.1 | @fontsource-variable/darker-grotesque |
| Atkinson Hyperlegible Next | OFL-1.1 | @fontsource-variable/atkinson-hyperlegible-next |
| Bricolage Grotesque | OFL-1.1 | https://github.com/ateliertriay/bricolage |
| Peças, peão professor, azulejos e ícones | AGPL-3.0-or-later | Desenhadas para este projeto |
| chess.js | BSD-2-Clause | Cópia do protótipo |
| Partida e avaliações de exemplo | Sem dado de terceiros | Geradas com Stockfish 19 lite. O motor não é distribuído aqui |

## Protótipo (`prototipo/`)

| Item | Licença |
|---|---|
| chess.js | BSD-2-Clause |
| 620 exercícios do Lichess | CC0 |
| Peças em SVG do `index.html` | **Origem não registrada.** Não reaproveitar no app |

## Previstas, ainda não instaladas

| Item | Versão conferida | Licença | Fase |
|---|---|---|---|
| @lichess-org/chessground | 10.5.0 | GPL-3.0-or-later | 1 |
| stockfish | 19.0.2 | GPL-3.0 | 1 |
| Maia-3 (código) | main de 25/05/2026 | AGPL-3.0 | 1 |
| Maia-3 (pesos) | 5M | O cartão do modelo remete à licença do repositório. Ver `docs/duvidas.md` | 1 |
| dexie | 4.4.7 | Apache-2.0 | 1 |
| ts-fsrs | 6.0.1 | MIT | 3 |
