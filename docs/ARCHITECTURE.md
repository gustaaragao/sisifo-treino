# Arquitetura do Sistema — Sísifo Treino

> **Escopo de plataforma:** o Sísifo Treino é um aplicativo **exclusivamente mobile Android** (`com.sisifo.treino`, APK 100% offline). Não há hospedagem web nem versão desktop.

## 1. Visão Geral em Camadas

O projeto adota uma arquitetura modular em **camadas unidirecionais** usando **ES Modules nativos** e **Web Components** (Light DOM), sem frameworks nem etapas de transpilação, empacotada dentro de um **APK Android 100% offline** (`android/`).

```mermaid
flowchart TD
  APK["Android WebView + WebViewAssetLoader (android/)"] --> HTML["index.html (Shell + Web Components)"]
  HTML --> MAIN["src/main.js (Bootstrap & Router)"]
  MAIN --> VIEWS["src/views/* (Telas com mount/cleanup)"]
  MAIN --> WC["src/components/* (Web Components & Modais)"]
  VIEWS --> WC
  VIEWS --> SERVICES["src/services/* (Casos de uso)"]
  WC --> SERVICES
  SERVICES --> STORE["src/core/store.js (Estado Pub/Sub)"]
  SERVICES --> UTILS["src/utils/* (Funções puras)"]
  VIEWS --> UTILS
  STORE --> STORAGE["src/core/storage.js (IndexedDB + localStorage)"]
```

### Responsabilidade de cada camada
| Camada | Pasta | Responsabilidade | Regra de dependência |
| :--- | :--- | :--- | :--- |
| **Android Shell** | `android/` | WebView nativa, `WebViewAssetLoader` local e ponte `SisifoAndroid` (`shareFile`, `saveFile`, `vibrate`, `haptic`, `setKeepScreenOn`, `scheduleRestAlert`/`cancelRestAlert`, `checkAppUpdate`/`downloadAndInstallUpdate`). | Não contém lógica de negócio de treino. |
| **Core** | `src/core/` | Constantes, dados iniciais, persistência e estado reativo (`store`). | Não depende de `views` nem `components`. |
| **Utils** | `src/utils/` | Funções puras (formatação, matemática de treino, PRs, áudio/vibração, ambiente). | Preferencialmente puras e sem estado global. |
| **Services** | `src/services/` | Regras de negócio stateful (sessão ativa, cronômetro de descanso, backup JSON/CSV). | Pode usar `core` e `utils`; não manipula DOM diretamente. |
| **Components** | `src/components/` | Web Components (`<app-*>`) e modais reutilizáveis. | Encapsulam marcação e interação própria. |
| **Views** | `src/views/` | Telas completas (`home`, `workout`, `plans`, `history`, `settings`). | Compoem componentes/services e retornam `cleanup()`. |

## 2. Fluxo de Estado e Renderização

1. O `store` (`src/core/store.js`) mantém dois objetos distintos:
   - `state`: dados persistidos (fichas, biblioteca, sessões, treino ativo, configurações).
   - `ui`: estado efêmero de navegação (aba ativa, sub-aba, semana selecionada, treino em edição).
2. Mutações com impacto estrutural chamam `store.persist({ render: true })`, que:
   - Grava imediatamente no `localStorage` (síncrono) e no `IndexedDB` (assíncrono).
   - Notifica assinantes (`main.js`, `<app-bottom-nav>`), disparando `cleanup()` da view atual e `mount()` da próxima.
3. Mutações de alta frequência (ex.: digitação de carga/repetições/observações no modo treino) chamam `store.persist({ render: false })`, salvando os dados e atualizando apenas os badges afetados no DOM, preservando foco e teclado virtual no celular.

## 3. Persistência Offline e Resiliência

- **Armazenamento primário:** `IndexedDB` (`SisifoTreinoDB` v2: stores `kv` + `snapshots` com retenção de 8 pontos) para suportar anos de histórico sem atingir limites de quota pequenos.
- **Espelho síncrono e fallback:** `localStorage` (`sisifo_treino_state_v1`, com migração automática da chave legada `meus_treinos_app_state_v1`) dentro de blocos `try/catch`. Garante gravação síncrona no evento `visibilitychange` caso o Android encerre o app em segundo plano.
- **Backup portátil:** exportação/compartilhamento nativo em JSON/CSV (`src/services/backup.js` integrado à ponte `window.SisifoAndroid`).

## 4. Runtime Mobile de Produção vs. Ambiente Local de Dev/CI

- **Produção (exclusivamente Android APK):**
  1. `npm run build` gera o bundle estático em `dist/` com versão injetada (`window.__SISIFO_TREINO_VERSION__`) e também a cópia secundária de contingência (`dist/sisifo-treino-offline.html`).
  2. `npm run android:prepare` copia `dist/` para `android/app/src/main/assets/www/` e os ícones PNG para `android/app/src/main/res/`.
  3. O Gradle compila o projeto nativo em `android/` e o `MainActivity.java` serve os arquivos localmente via `WebViewAssetLoader` em `https://appassets.androidplatform.net/assets/www/index.html` com MIME types estritos para ES Modules (`text/javascript`). O APK funciona 100% offline; a permissão `INTERNET` existe exclusivamente para o atualizador nativo (`ApkUpdater.java`) consultar e baixar novas releases públicas no GitHub — tanto **sob demanda** (botão em Configurações) quanto em **checagem silenciosa em segundo plano** ao abrir o APK com internet (`navigator.onLine !== false`).
  4. Ao instalar uma versão nova do APK assinada com a mesma keystore, o Android atualiza apenas os assets embutidos e preserva intactos o `IndexedDB` e o `localStorage` do usuário.
- **Desenvolvimento e CI (sem deploy web):** `scripts/dev-server.mjs`, `sw.js`, `manifest.webmanifest` e os testes E2E em Chrome headless (`tests/e2e.mjs`) existem exclusivamente para desenvolvimento local e validação automatizada. No APK nativo, o registro de Service Worker é desativado automaticamente.

## 5. Convenções de Desenvolvimento

- **ES Modules puros:** use caminhos relativos explícitos com `.js`, apenas `import { ... }`, `import '...'` e `export const|let|var|function|async function|class` (compatível com `scripts/build-offline.mjs`). Mantenha cálculos em `src/utils/` puros e evite poluir `window`.
- **Web Components em Light DOM:** compartilhe `styles/tokens.css`, limpe assinaturas no `disconnectedCallback()` e passe objetos complexos via propriedades JS (`el.data = ...`) em vez de atributos HTML grandes.
- **Ciclo de vida de Views:** toda view `mount<Nome>View(container)` deve retornar `cleanup()` removendo listeners e timers; prefira delegação de eventos (`data-action` / `data-<view>-action`).
- **Segurança, toque e modais:** sanitize textos dinâmicos com `esc()`, garanta área clicável mínima de `44px × 44px`, `aria-label` em botões só de ícone, inputs com `font-size: 16px` e `inputmode` apropriado, e modais fecháveis por botão, clique fora e `Escape`.
- **Testes e commits:** acompanhe regras novas em `src/utils/` ou `src/services/` com testes em `tests/` (`node:test` + `node:assert/strict`) e use Conventional Commits.
