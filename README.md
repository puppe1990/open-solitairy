# Open Solitairy — Paciência Clássica

Jogo de Paciência (Klondike) em React + Vite + TypeScript.

Gate: `bun run ci` (Prettier, ESLint, typecheck e `bun test`); pre-commit via Husky + lint-staged.

PWA: manifest em `public/manifest.webmanifest`, ícones via `bash scripts/render-icons.sh` (rsvg-convert), `public/sw.js` com precache gerado no build (`pwa-precache-manifest` no `vite.config.ts`). OG 1200×630 em `public/og.png` (fonte em `scripts/og.html`). Deploy: `bun run build` e `cleat drop dist --app open-solitairy`.
