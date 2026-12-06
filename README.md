# Meus Treinos — Diário de Academia (PWA Offline + Vercel)

Aplicativo web mobile-first (PWA) feito em **HTML, CSS e JavaScript Vanilla moderno** (ES Modules nativos + Web Components, zero frameworks, zero dependências npm), 100% offline, pronto para **deploy na Vercel** com **atualização automática no celular** e **extração de cópia offline em arquivo único (`.html`)**.

## Documentação e Arquitetura (para humanos e IA)
- [AGENTS.md](./AGENTS.md) — Guia de contexto, regras e mapa rápido para agentes de IA
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — Arquitetura em camadas, fluxo de estado, persistência e ciclo de atualização PWA
- [docs/DATA_MODEL.md](./docs/DATA_MODEL.md) — Esquema completo de dados (`IndexedDB`/`localStorage`), backup JSON e invariantes
- [docs/CONVENTIONS.md](./docs/CONVENTIONS.md) — Boas práticas Vanilla Web (Web Components, views `mount`/`cleanup`, a11y, segurança)
- [docs/DEPLOY.md](./docs/DEPLOY.md) — Deploy na Vercel, pipelines CI/CD e extração offline

## Comandos disponíveis (Node >= 20, sem `npm install`)

```bash
npm run dev            # Servidor local em http://localhost:8000
npm run lint:check     # Valida sintaxe JS, JSONs, precache SW e zero URLs externas
npm test               # Testes unitários nativos (node:test)
npm run build          # Gera dist/ (deploy Vercel) + dist/meus-treinos-offline.html
npm run test:e2e       # Testes E2E em Chrome headless (dist/ PWA + offline via file://)
npm run preview        # Sobe servidor local servindo o build de produção (dist/)
```

## Como usar offline no celular com atualizações automáticas

1. **Publique na Vercel:** conecte este repositório na Vercel (`vercel.json` já configura `npm run build`, saída em `dist/` e headers `no-cache` para `sw.js`/`version.json`/`index.html`).
2. **Instale no celular pela URL da Vercel:**
   - **Android (Chrome):** menu **⋮** → **Instalar aplicativo**.
   - **iPhone/iPad (Safari):** **Compartilhar** → **Adicionar à Tela de Início**.
3. **Uso 100% offline + auto-atualização:** o Service Worker pré-carrega todo o app para funcionar em modo avião na academia. Sempre que você subir uma nova versão na branch `main`, na próxima abertura com internet o celular baixa a nova versão automaticamente e exibe o banner **"Nova versão disponível — Atualizar"** (sem perder seus treinos salvos no IndexedDB).
4. **Cópia offline em arquivo único (`.html`):** a cada build é gerado `dist/meus-treinos-offline.html` (disponível no menu **Ajustes → Baixar cópia offline (.html)** do app na Vercel e nos artefatos do GitHub Actions).
