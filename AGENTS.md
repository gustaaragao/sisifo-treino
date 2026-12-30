# AGENTS.md — Guia de Contexto para Agentes de IA

Este documento fornece o contexto técnico e arquitetural essencial para que agentes de IA entendam rapidamente o propósito, as regras e a estrutura do projeto **Sísifo Treino** (`sisifo-treino` · APK Android `com.sisifo.treino`).

## 1. Propósito da Aplicação
Aplicativo **exclusivamente mobile Android** (`com.sisifo.treino`, **APK 100% offline** via WebView nativa com assets embutidos em `WebViewAssetLoader`, sem hospedagem web nem interface desktop) para registro pessoal de treinos de academia (cargas, repetições, exercícios de cardio/tempo, descanso, recordes pessoais e evolução gráfica).

Os arquivos `sw.js`, `manifest.webmanifest` e `scripts/dev-server.mjs` existem **apenas para preview e testes locais/CI**. O arquivo `dist/sisifo-treino-offline.html` é mantido apenas como **cópia extraível secundária de contingência**.

## 2. Princípios Arquiteturais Inegociáveis
1. **Vanilla Web puro:** HTML5 semântico, CSS moderno com Custom Properties e JavaScript ES Modules nativos. **Zero frameworks, zero dependências npm, zero requisições a CDNs/fontes externas.**
2. **Offline-first e zero perda de dados:** persistência dupla em **IndexedDB** + espelho síncrono em **`localStorage`** (`src/core/storage.js`) com cofre local de auto-snapshots. Cada série concluída ou alterada é salva imediatamente, não apenas ao finalizar o treino.
3. **UX exclusivamente mobile para uso com uma mão:** botões e controles com alvo mínimo de `44px × 44px`, navegação por barra inferior (`<app-bottom-nav>`), inputs numéricos com `font-size: 16px` e modais em formato *bottom sheet*. Não projete layouts para desktop.
4. **Atualização sem perda de foco:** edições em inputs numéricos/notas no modo treino (`src/views/workout-view.js`) atualizam o estado e apenas os badges necessários no DOM, sem re-renderizar o container.
5. **Segurança e acessibilidade:** todo texto dinâmico inserido em `innerHTML` **deve** passar por `esc()` (`src/utils/format.js`); toda ação destrutiva exige confirmação via `<app-modal>`.
6. **Compatível com o APK Android offline (+ cópia extraível de contingência):** toda alteração em arquivos estáticos deve continuar compatível com `scripts/build.mjs`, `scripts/prepare-android.mjs` (que embute `dist/` em `android/app/src/main/assets/www/`) e a cópia secundária `dist/sisifo-treino-offline.html`.

## 3. Mapa de Diretórios
```text
index.html                  -> Shell HTML semântico com Web Components
manifest.webmanifest        -> Manifesto usado apenas em preview/testes locais
sw.js                       -> Service Worker apenas para preview/testes locais (desativado no APK Android)
version.json                -> Metadados da versão atual (atualizado no build)
package.json                -> Scripts nativos Node (zero dependências)
android/                    -> Projeto Android nativo (WebView + WebViewAssetLoader 100% offline)
styles/
  tokens.css                -> Tokens de cor, tipografia, raios e safe-area
  base.css                  -> Reset, acessibilidade e layout base
  components.css            -> Estilos dos componentes e views
src/
  main.js                   -> Bootstrap, registro de Web Components e roteamento
  core/                     -> Constantes, dados iniciais, storage e store Pub/Sub
  utils/                    -> Funções puras (format, workout-math, feedback, pwa, id)
  services/                 -> Regras de negócio (rest-timer, workout-session, backup)
  components/               -> Web Components nativos (<app-*>) e modais isolados
  views/                    -> Telas com ciclo de vida mount(container) -> cleanup()
scripts/
  build.mjs                 -> Gera dist/ + HTML offline único
  prepare-android.mjs       -> Copia dist/ e ícones para android/app/src/main/
  build-offline.mjs         -> Empacotador zero-deps para arquivo único offline
  check.mjs                 -> Valida sintaxe JS, JSONs, precache SW e zero URLs externas
  dev-server.mjs            -> Servidor HTTP local em Node puro (apenas dev/CI)
tests/                      -> Testes unitários nativos (node:test) e E2E
docs/                       -> Documentação detalhada (ARCHITECTURE, DATA_MODEL, DEPLOY)
.github/workflows/          -> Pipelines CI, Build APK Android e Release automática
```

## 4. Onde Fazer Cada Tipo de Alteração
- **Novo cálculo ou regra de negócio pura:** `src/utils/workout-math.js` (e adicione teste em `tests/`).
- **Novo caso de uso de treino ativo:** `src/services/workout-session.js`.
- **Novo dado persistido:** atualize `createDefaultState()` em `src/core/default-data.js`, `normalizeState()` em `src/core/store.js` e documente em `docs/DATA_MODEL.md`.
- **Novo componente de UI reutilizável:** crie em `src/components/` como Custom Element (`<app-nome>`) em Light DOM e importe em `src/main.js`.
- **Nova tela ou alteração em tela existente:** `src/views/<tela>-view.js` (sempre retornando função `cleanup` para remover listeners/timers).
- **Novo arquivo JS/CSS criado:** adicione-o ao array `PRECACHE_ASSETS` em `sw.js` (o script `npm run lint:check` valida automaticamente).

## 5. Comandos de Verificação Obrigatórios Antes de Commit
```bash
npm run lint:check       # Verifica sintaxe JS, JSONs, precache SW e ausência de URLs externas
npm test                 # Executa testes unitários (node --test)
npm run build            # Gera dist/ e dist/sisifo-treino-offline.html
npm run android:prepare  # Prepara assets e ícones dentro de android/
```

## 6. Documentação Complementar
- Arquitetura, fluxos e convenções: [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)
- Modelo de dados e invariantes: [docs/DATA_MODEL.md](./docs/DATA_MODEL.md)
- Build do APK Android e CI/CD: [docs/DEPLOY.md](./docs/DEPLOY.md)
