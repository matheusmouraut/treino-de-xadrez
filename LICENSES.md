# Licenças

O código deste projeto está sob **AGPL-3.0-or-later** (texto em `LICENSE`), confirmada pelo dono do projeto em 22/12/2026. Versões e licenças conferidas em 22/12/2026 no npm, no PyPI, no Docker Hub e nos repositórios oficiais.

## Em uso

| Item | Versão | Licença | Onde |
|---|---|---|---|
| chessops | 0.15.2 | GPL-3.0-or-later | `packages/core` |
| react, react-dom | 19.3.1 | MIT | `apps/web` |
| vite | 8.4.5 | MIT | `apps/web` |
| @vitejs/plugin-react | 6.3.1 | MIT | `apps/web` |
| @lichess-org/chessground | 10.5.0 | GPL-3.0-or-later | `apps/web` |
| stockfish (compilação lite, um núcleo) | 19.0.2 | GPL-3.0 | `packages/motores`, roda no navegador |
| Maia-3, código e pesos de 5M | commit `1e13597` de 25/05/2026 | AGPL-3.0 no repositório. O cartão dos pesos remete a ela, ver `docs/duvidas.md` | `packages/motores/modelo`, convertido por `services/maia/converter.py` |
| onnxruntime-web | 1.31.1 | MIT | `packages/motores` |
| @supabase/supabase-js | 2.121.0 | MIT | `apps/web` |
| dexie | 4.4.7 | Apache-2.0 | `apps/web` |
| dexie-react-hooks | 4.4.0 | Apache-2.0 | `apps/web` |
| Darker Grotesque, Atkinson Hyperlegible Next, Figtree | ver amostras abaixo | OFL-1.1 | `packages/ui/fontes` |
| Peças, peão professor, azulejos, ícone e sons | deste projeto | AGPL-3.0-or-later | `packages/ui`, `apps/web` |
| Nomes de aberturas, lichess-org/chess-openings | commit `48a8c0e` | CC0 | `packages/content`, traduzidos por `data/aberturas.ts` |
| 50 mil exercícios do Lichess | base de dezembro de 2026 | CC0 | `packages/content/exercicios`, escolhidos por `data/exercicios.ts` |
| Frequência de lances em aberturas, contada em 180 mil partidas do Lichess | novembro de 2026 | CC0 | `packages/content/src/lances-dos-jogadores.json`, por `data/explorador.ts` |
| 160 mates e 239 posições calmas do Lichess | base de dezembro de 2026 | CC0 | `packages/content/mates.tsv` e `calmas.tsv`, escolhidos por `data/mates.ts` e `data/calmas.ts` |
| Médias de partidas do Lichess | novembro de 2026 | CC0 | `packages/content/src/estilos.json`, por `data/mestres.ts` |
| Médias de partidas de mestres | PGN Mentor, baixado em 23/12/2026 | Sem licença escrita. As partidas não são distribuídas, só contagens. Ver `docs/mestres.md` | `packages/content/src/estilos.json` |
| ts-fsrs | 6.0.1 | MIT | `packages/srs`, agenda da revisão |
| pdfjs-dist | 6.5.438 | Apache-2.0 | `apps/web`, lê o PDF que a pessoa abre |
| *Chess Fundamentals*, J. R. Capablanca, 1921 | Project Gutenberg 33870 | Domínio público no Brasil e nos EUA. Tradução deste projeto, AGPL-3.0-or-later | `packages/content/src/livros`, importado por `data/livros/importar.ts` |
| 447 exercícios do Lichess com temas | cópia do protótipo | CC0 | Só nos testes de `packages/core` |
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
| vite-plugin-pwa | 2.0.0 | MIT |
| fake-indexeddb | 6.2.9 | Apache-2.0 |
| vitest | 5.1.2 | MIT |
| @playwright/test | 1.66.1 | Apache-2.0 |
| @axe-core/playwright | 4.14.1 | MPL-2.0 |
| eslint | 10.17.0 | MIT |
| typescript-eslint | 8.76.0 | MIT |
| eslint-plugin-react-hooks | 7.1.1 | MIT |
| prettier | 3.10.3 | MIT |
| yaml | 2.9.1 | ISC |
| @types/* | ver lockfile | MIT |
| pytest | 9.2.0 | MIT |
| httpx | 0.29.0 | BSD-3-Clause |
| ruff | 0.17.8 | MIT |

A conversão do Maia usa `torch` e `onnx` fora do projeto. Não são dependências do app.

Antes de publicar o app para outras pessoas, falta uma tela com estes avisos e o endereço do código-fonte, como a AGPL e a GPL pedem.

As dependências indiretas do npm usam MIT, Apache-2.0, ISC, BSD, MPL-2.0, BlueOak-1.0.0 e CC-BY-4.0. Para listar: `pnpm licenses list`.

## Fotos dos mestres (`packages/content/retratos`)

São 16 fotos reais do Wikimedia Commons, cortadas em quadrado e sem outra alteração. Autor, licença e página de cada uma estão em `packages/content/src/creditos.ts` e aparecem no app em "Sobre os mestres". As que têm licença CC BY-SA continuam com ela depois do corte.

A licença da foto não cobre o direito de imagem da pessoa. Quatro delas estão vivas: Kasparov, Karpov, Polgár e Mecking. Antes de cobrar pelo app ou usar as fotos em divulgação, pedir autorização ou trocar esses quatro.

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

## Protótipo (`prototipo/`, fora do repositório)

| Item | Licença |
|---|---|
| chess.js | BSD-2-Clause |
| 620 exercícios do Lichess | CC0 |
| Peças em SVG do `index.html` | **Origem não registrada.** Não reaproveitar no app |

## Previstas, ainda não instaladas

| Item | Versão conferida | Licença | Fase |
|---|---|---|---|
| ts-fsrs | 6.0.1 | MIT | 3 |
