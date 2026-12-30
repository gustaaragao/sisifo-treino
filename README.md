# Sísifo Treino — Diário de Academia (APK Android 100% Offline)

> *Empurre a pedra. Todo dia.* — Aplicativo pessoal mobile-first empacotado como **APK Android 100% offline** (WebView nativa com assets embutidos, zero servidor ou hospedagem web), feito em **HTML, CSS e JavaScript Vanilla moderno** (ES Modules nativos + Web Components, zero frameworks, zero dependências npm).

## Documentação e Arquitetura (para humanos e IA)
- [AGENTS.md](./AGENTS.md) — Guia de contexto, regras e mapa rápido para agentes de IA
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — Arquitetura em camadas, fluxo de estado, persistência e integração com o APK Android
- [docs/DATA_MODEL.md](./docs/DATA_MODEL.md) — Esquema completo de dados (`IndexedDB`/`localStorage`), backup JSON e invariantes
- [docs/CONVENTIONS.md](./docs/CONVENTIONS.md) — Boas práticas Vanilla Web (Web Components, views `mount`/`cleanup`, a11y, segurança)
- [docs/DEPLOY.md](./docs/DEPLOY.md) — Geração automática do APK Android, keystore de assinatura e releases no GitHub

## Comandos disponíveis (Node >= 20, sem `npm install`)

```bash
npm run dev              # Servidor local em http://localhost:8000
npm run lint:check       # Valida sintaxe JS, JSONs, precache SW e zero URLs externas
npm test                 # Testes unitários nativos (node:test)
npm run build            # Gera dist/ e dist/sisifo-treino-offline.html
npm run android:prepare  # Copia dist/ e ícones para o projeto Android (android/)
npm run test:e2e         # Testes E2E em Chrome headless (dist/ + offline via file://)
npm run preview          # Sobe servidor local servindo o build de produção (dist/)
```

## Como instalar e atualizar no Android (APK 100% Offline)

1. A cada commit liberável na branch `main` (`feat:` / `fix:`), o GitHub Actions compila e assina automaticamente o arquivo **`sisifo-treino.apk`** nas **GitHub Releases**.
2. Baixe `sisifo-treino.apk` no celular e instale — o app roda **100% offline** sem precisar de internet nem de página hospedada (nem permissão de rede é solicitada).
3. Para atualizar no futuro, basta baixar o novo `sisifo-treino.apk` e instalar por cima: todos os seus treinos, fichas, histórico e cofre de auto-snapshots permanecem preservados (desde que a mesma keystore fixa esteja configurada nos Secrets do GitHub).
