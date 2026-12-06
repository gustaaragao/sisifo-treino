# Arquitetura do Sistema — Sísifo Treino

## 1. Visão Geral em Camadas

O projeto adota uma arquitetura modular em **camadas unidirecionais** usando **ES Modules nativos** e **Web Components** (Light DOM), sem frameworks nem etapas de transpilação.

```mermaid
flowchart TD
  HTML["index.html (Shell + Web Components)"] --> MAIN["src/main.js (Bootstrap & Router)"]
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
| **Core** | `src/core/` | Constantes, dados iniciais, persistência e estado reativo (`store`). | Não depende de `views` nem `components`. |
| **Utils** | `src/utils/` | Funções puras (formatação, matemática de treino, PRs, áudio/vibração, PWA). | Preferencialmente puras e sem estado global. |
| **Services** | `src/services/` | Regras de negócio stateful (sessão ativa, cronômetro de descanso, backup JSON). | Pode usar `core` e `utils`; não manipula DOM diretamente. |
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

- **Armazenamento primário:** `IndexedDB` (`SisifoTreinoDB`, store `kv`, chave `state`) para suportar anos de histórico sem atingir limites de quota pequenos.
- **Espelho síncrono e fallback:** `localStorage` (`sisifo_treino_state_v1`, com migração automática da chave legada `meus_treinos_app_state_v1`) dentro de blocos `try/catch`. Garante gravação síncrona no evento `visibilitychange` caso o sistema operacional mobile encerre a aba em segundo plano.
- **Backup portátil:** exportação e importação em JSON validado (`src/services/backup.js`).

## 4. Estratégia de Atualização Offline no Celular (PWA + Vercel)

Quando instalado no celular a partir da URL da Vercel, o app funciona 100% offline via Service Worker (`sw.js`) e se **atualiza automaticamente** sempre que uma nova versão vai ao ar:

```mermaid
sequenceDiagram
  participant User as Celular (PWA Instalado)
  participant SW as Service Worker (sw.js)
  participant Vercel as Vercel Edge (no-cache em sw.js/version.json)

  User->>SW: Abre app / volta do segundo plano
  SW->>Vercel: Verifica novo sw.js (e version.json)
  alt Há nova versão publicada
    Vercel-->>SW: Novo sw.js (CACHE_NAME atualizado pelo build)
    SW->>Vercel: Precache de todos os arquivos da nova versão
    SW-->>User: Dispara evento de atualização disponível
    alt Sem treino ativo em andamento
      User->>SW: Exibe banner "Atualizar agora" (ou aplica ao clicar)
      SW->>SW: skipWaiting() + limpa caches antigos
      SW-->>User: Recarrega com nova versão (dados preservados no IndexedDB)
    end
  else Sem internet (modo avião / academia)
    SW-->>User: Serve todos os arquivos instantaneamente do Cache Storage
  end
```

### Extração de arquivo único offline (`sisifo-treino-offline.html`)
Além do PWA instalável em `https://sisifo-treino.vercel.app`, o script `scripts/build-offline.mjs` empacota todo o projeto (CSS + módulos ES + ícones) em um **único arquivo HTML autossuficiente** (`dist/sisifo-treino-offline.html`):
- Gerado automaticamente em todo build (`npm run build`), publicado junto na Vercel (acessível em Ajustes → "Baixar cópia offline (.html)") e anexado como artefato no GitHub Actions.
- Usa a **mesma estrutura de dados e backup JSON**, permitindo migrar dados livremente entre o PWA da Vercel e o arquivo local.
