# Sísifo Treino — Diário de Academia (PWA Offline)

> *Empurre a pedra. Todo dia.* — Aplicativo web mobile-first (PWA) publicado em **[sisifo-treino.vercel.app](https://sisifo-treino.vercel.app)**, feito em **HTML, CSS e JavaScript Vanilla moderno** (ES Modules nativos + Web Components, zero frameworks, zero dependências npm), 100% offline, com **atualização automática no celular** e **extração de cópia offline em arquivo único (`sisifo-treino-offline.html`)**.

## Documentação e Arquitetura (para humanos e IA)
- [AGENTS.md](./AGENTS.md) — Guia de contexto, regras e mapa rápido para agentes de IA
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — Arquitetura em camadas, fluxo de estado, persistência e ciclo de atualização PWA
- [docs/DATA_MODEL.md](./docs/DATA_MODEL.md) — Esquema completo de dados (`IndexedDB`/`localStorage`), backup JSON e invariantes
- [docs/CONVENTIONS.md](./docs/CONVENTIONS.md) — Boas práticas Vanilla Web (Web Components, views `mount`/`cleanup`, a11y, segurança)
- [docs/DEPLOY.md](./docs/DEPLOY.md) — Deploy em `sisifo-treino.vercel.app`, CI e extração offline

## Comandos disponíveis (Node >= 20, sem `npm install`)

```bash
npm run dev            # Servidor local em http://localhost:8000
npm run lint:check     # Valida sintaxe JS, JSONs, precache SW e zero URLs externas
npm test               # Testes unitários nativos (node:test)
npm run build          # Gera dist/ (Vercel) + dist/sisifo-treino-offline.html
npm run test:e2e       # Testes E2E em Chrome headless (dist/ PWA + offline via file://)
npm run preview        # Sobe servidor local servindo o build de produção (dist/)
```

## Como usar offline no celular com atualizações automáticas

1. **Publique na Vercel:** importe o repositório `sisifo-treino` na Vercel com nome do projeto `sisifo-treino` (`https://sisifo-treino.vercel.app`). O `vercel.json` já configura `npm run build`, saída em `dist/` e headers `no-cache` para `sw.js`/`version.json`/`index.html`.
2. **Instale no celular pela URL `https://sisifo-treino.vercel.app`:**
   - **Android (Chrome):** menu **⋮** → **Instalar aplicativo**.
   - **iPhone/iPad (Safari):** **Compartilhar** → **Adicionar à Tela de Início**.
3. **Uso 100% offline + auto-atualização:** o Service Worker pré-carrega todo o app para funcionar em modo avião na academia. Sempre que você subir uma atualização na `main`, na próxima abertura com internet o celular baixa a nova versão e exibe **"Nova versão disponível — Atualizar"** (sem perder seus treinos salvos no IndexedDB).
4. **Cópia offline em arquivo único (`.html`):** a cada build é gerado `dist/sisifo-treino-offline.html` (disponível em **Ajustes → Baixar cópia offline (.html)** no app e nos artefatos do GitHub Actions).
