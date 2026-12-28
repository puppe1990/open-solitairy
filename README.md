<p align="center">
  <img src="public/og.jpg" alt="Paciência Clássica — jogo de Paciência (Klondike) para celular" width="100%" />
</p>

<h1 align="center">Paciência Clássica</h1>

<p align="center">
  O clássico Klondike para celular e desktop: tema personalizável, desfazer ilimitado, dicas
  inteligentes e desafio diário. Instalável como app e funciona offline.
</p>

<p align="center">
  <a href="https://github.com/puppe1990/open-solitairy/actions/workflows/ci.yml"><img src="https://github.com/puppe1990/open-solitairy/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI" /></a>
  <img src="https://img.shields.io/badge/PWA-instal%C3%A1vel%20e%20offline-0F5132?style=flat-square" alt="PWA instalável e offline" />
  <img src="https://img.shields.io/badge/React-19-0F5132?style=flat-square&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-6-0F5132?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 6" />
  <img src="https://img.shields.io/badge/Bun-1.4-0F5132?style=flat-square&logo=bun&logoColor=white" alt="Bun 1.4" />
</p>

<p align="center">
  <a href="https://open-solitairy.sites.gestaobem.com"><strong>Jogue agora →</strong></a>
</p>

## Prints

|                                                                Início                                                                |                                                      Mesa                                                       |                                                                   Temas                                                                   |                                                    Desafio diário                                                     |
| :----------------------------------------------------------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------------------------: | :---------------------------------------------------------------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------------------------------: |
| <img src="docs/screenshots/title.png" width="195" alt="Tela inicial com escolha de comprar 1 ou 3 cartas, jogar e desafio diário" /> | <img src="docs/screenshots/game.png" width="195" alt="Mesa de Paciência com monte, fundações e sete colunas" /> | <img src="docs/screenshots/themes.png" width="195" alt="Personalização de tema: cor da mesa, verso, estilo das cartas, som e vibração" /> | <img src="docs/screenshots/daily.png" width="195" alt="Desafio diário com semente fixa, sequência e ranking local" /> |

## Recursos

- **Klondike clássico** — compre 1 ou 3 cartas, mova por toque ou arraste, desfazer ilimitado, auto-completar e pausa.
- **Dicas inteligentes** — o solver aponta a jogada e mostra o passo a passo da estratégia.
- **Desafio diário** — mesma semente para todo mundo a cada dia, com sequência, melhores tempos e ranking local por tempo/jogadas.
- **Estatísticas** — taxa de vitória, recorde, médias, histórico de partidas ganhas e gráfico de evolução.
- **Temas e acessibilidade** — cores de mesa e verso livres, estilos de carta (clássico, creme, 4 cores, noturno), perfis de som, vibração, índice grande, modo canhoto e dica estratégica.
- **PWA offline** — instalável na tela inicial, abre em modo standalone em retrato e funciona sem internet depois da primeira visita.
- **Sem conta e sem backend** — tema, partida em andamento, estatísticas e desafio ficam no `localStorage` do aparelho.
- **Atalhos de teclado** — `Enter`/`Espaço` inicia, `Z` desfaz, `H` mostra dica, `P` pausa, `M` liga/desliga o som e `Esc` volta/fecha modais.

## Stack

- React 19, TypeScript 6, Vite 8 e Tailwind CSS 4
- d3 (gráfico de evolução) e lucide-react (ícones)
- Fraunces e Plus Jakarta Sans via Google Fonts
- Som sintetizado em Web Audio e vibração via Vibration API
- Bun 1.4, ESLint 10, Prettier 3, Husky + lint-staged e GitHub Actions

## Rodando local

Requer **Node 22+** e **Bun 1.4+**.

```bash
git clone https://github.com/puppe1990/open-solitairy.git
cd open-solitairy
bun install
bun run dev
```

Abre em `http://localhost:3000`.

| Comando                           | O que faz                                      |
| --------------------------------- | ---------------------------------------------- |
| `bun run dev`                     | Servidor de desenvolvimento do Vite            |
| `bun run build`                   | Gera o build estático em `dist/`               |
| `bun run preview`                 | Serve o build de produção localmente           |
| `bun run test`                    | Roda os testes (`node:test` via `bun test`)    |
| `bun run lint` / `lint:fix`       | ESLint com `--max-warnings 0`                  |
| `bun run typecheck`               | `tsc --noEmit`                                 |
| `bun run format` / `format:check` | Prettier                                       |
| `bun run ci`                      | `format:check` + `lint` + `typecheck` + `test` |
| `bun run clean`                   | Remove `dist/` e `server.js`                   |

## Testes e qualidade

`bun run ci` é o gate único: Prettier, ESLint, typecheck e 49 testes em 8 arquivos (`src/game/*.test.ts`) cobrindo regras do Klondike, solver, estratégia/dicas, desafio diário, estatísticas, tema/som, movimento e cascata de vitória.

O hook de `pre-commit` (Husky + lint-staged) roda ESLint/Prettier nos arquivos alterados e a suíte inteira. O workflow [`ci.yml`](.github/workflows/ci.yml) roda o mesmo gate no GitHub Actions a cada push e pull request para `main`, com Node 22 e Bun 1.4.5.

## PWA, ícones e OG

- `public/manifest.webmanifest` — nome, cores, modo `standalone` e ícones.
- `public/sw.js` — precache do app shell e assets (lista gerada no build pelo plugin `pwa-precache-manifest` do `vite.config.ts`) e fallback offline nas navegações.
- `public/favicon.svg` → `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` gerados por `bash scripts/render-icons.sh` (`rsvg-convert`).
- `public/og.jpg` (1200×630, ~100 KB) — fonte em `scripts/og.html` com screenshot real do app em `scripts/og-phone.png`; JPEG leve para caber nos limites de WhatsApp/Facebook.

## Estrutura

```text
src/
  game/        regras, solver, dicas, desafio diário, estatísticas, temas, som/vibração e testes
  components/  cartas, modais e telas (título, temas, estatísticas, desafio, vitória…)
  App.tsx      mesa, interação, persistência e atalhos
  main.tsx     entrada + registro do service worker em produção
  index.css    Tailwind, feltro e animações
public/        manifest, sw.js, ícones, favicon.svg e og.jpg
scripts/       render-icons.sh, og.html e og-phone.png
```

## Deploy

No ar em **https://open-solitairy.sites.gestaobem.com**.

É um site estático: `bun run build` gera `dist/` e o conteúdo é publicado na Cleat (app `open-solitairy`, runtime static, server `gestaobem-cx43`). Restage local: `cleat drop dist --app open-solitairy`.
