# Meus Treinos — Diário de Academia (PWA Offline)

Aplicativo web mobile-first (PWA) feito em **HTML, CSS e JavaScript Vanilla moderno** (ES Modules nativos + Web Components, sem frameworks, sem build e sem dependências externas), 100% offline.

## Arquitetura em Componentes

```text
.
├── index.html                   # Shell semântico enxuto com Web Components
├── manifest.webmanifest         # Manifesto PWA para instalação (Android/iOS)
├── sw.js                        # Service Worker com precache offline
├── assets/
│   └── icon.svg                 # Ícone vetorial do app
├── styles/
│   ├── tokens.css               # Design tokens (cores, raios, safe-area)
│   ├── base.css                 # Reset, tipografia, acessibilidade e layout
│   └── components.css           # Estilos dos componentes e telas
├── src/
│   ├── main.js                  # Bootstrap, registro de componentes e roteamento
│   ├── core/
│   │   ├── constants.js         # Constantes e nomes de dias/abas
│   │   ├── default-data.js      # Plano inicial Upper/Lower 6x e biblioteca
│   │   ├── storage.js           # IndexedDB + espelho/fallback localStorage
│   │   └── store.js             # Store reativo (Pub/Sub) com auto-save
│   ├── utils/
│   │   ├── id.js                # Geração de IDs
│   │   ├── format.js            # Escape XSS, números, datas, relógio e volume
│   │   ├── workout-math.js      # Conversão kg/lb, histórico, PRs e resumo semanal
│   │   ├── feedback.js          # Web Audio API (bipe) e vibração
│   │   └── pwa.js               # Registro do Service Worker e ícone iOS
│   ├── services/
│   │   ├── rest-timer.js        # Cronômetro de descanso baseado em timestamp
│   │   ├── workout-session.js   # Casos de uso da sessão de treino ativa
│   │   └── backup.js            # Exportação e validação/importação JSON
│   ├── components/              # Web Components nativos e modais reutilizáveis
│   │   ├── bottom-nav.js        # <app-bottom-nav>
│   │   ├── rest-timer-bar.js    # <app-rest-timer>
│   │   ├── toast-stack.js       # <app-toast-stack>
│   │   ├── modal-dialog.js      # <app-modal>
│   │   ├── week-strip.js        # <app-week-strip>
│   │   ├── line-chart.js        # <app-line-chart> (SVG puro interativo)
│   │   ├── exercise-card.js     # Card de exercício e linhas de série
│   │   └── modals/              # Modais isolados (treino, exercício, ficha, sessão)
│   └── views/                   # Telas desacopladas com ciclo de vida (mount/cleanup)
│       ├── home-view.js
│       ├── workout-view.js
│       ├── plans-view.js
│       ├── history-view.js
│       └── settings-view.js
└── tests/
    └── workout-math.test.mjs    # Testes unitários nativos (node:test)
```

## Como executar localmente e testar

Como o projeto usa **ES Modules nativos** e **Service Worker**, sirva a pasta por um servidor HTTP local (sem precisar instalar nada):

```bash
python3 -m http.server 8000
```

Abra `http://localhost:8000` no navegador. Para rodar os testes unitários:

```bash
node --test tests/workout-math.test.mjs
```

## Como abrir no celular e instalar na tela inicial

1. **Hospedagem (recomendado):** publique no **GitHub Pages** ou **Netlify**, ou acesse pela mesma rede Wi-Fi usando o IP do computador (`http://SEU-IP:8000`).
2. **Android (Chrome):** abra o link → menu **⋮** → **Instalar aplicativo** (ou **Adicionar à tela inicial**).
3. **iPhone / iPad (Safari):** abra o link → botão **Compartilhar** → **Adicionar à Tela de Início** → **Adicionar**.
