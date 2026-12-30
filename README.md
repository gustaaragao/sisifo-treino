# Sísifo Treino

Diário pessoal de treinos de academia **exclusivamente mobile (Android APK 100% offline)** — sem hospedagem web nem versão desktop.

## Funcionalidades principais

- **Modo treino:** registro rápido de carga/reps/tempo sem perda de foco, tipos de série (Normal, Aquecimento, Drop-set, Falha), gerador de aquecimento, calculadora de anilhas, RIR/RPE, notas fixadas por exercício, sugestão de sobrecarga progressiva, troca/adição de exercício no meio do treino, treino livre e cronômetro de descanso persistente com notificação nativa.

- **Fichas e catálogo:** múltiplas fichas, reordenação por arraste, catálogo com 84 exercícios em português (guia passo a passo, animação SVG e mapa muscular).

- **Histórico e evolução:** calendário mensal, streak semanal, volume semanal por músculo com mapa de calor interativo, gráficos SVG de 1RM estimado (Epley/Brzycki), carga e volume, quadro de recordes pessoais (PRs e Rep Maxes), peso/medidas corporais com média móvel de 7 dias e força relativa.

- **Backup e portabilidade:** persistência dupla (`IndexedDB` + `localStorage`), cofre local de auto-snapshots, backup/mesclagem JSON e importação/exportação CSV compatível com Strong e Hevy.

## Arquitetura

- **Shell nativo Android (`android/`):** WebView nativa com `WebViewAssetLoader` servindo os arquivos embutidos em `assets/www/` (sem servidor externo) e ponte `window.SisifoAndroid` para recursos do celular (compartilhar/salvar backups, vibração/haptic, tela ligada, alarmes de descanso e atualização via GitHub Releases).
- **Interface Vanilla Web pura (`src/`, `styles/`):** HTML5 semântico, CSS Custom Properties e ES Modules nativos (zero frameworks e zero dependências npm), organizados em `views/` (telas com ciclo `mount`/`cleanup`), `components/` (Web Components em Light DOM), `services/` (casos de uso), `core/` (estado Pub/Sub e catálogo) e `utils/` (funções puras).
- **Persistência local offline:** gravação dupla em `IndexedDB` + espelho síncrono em `localStorage`, com Cofre Local de auto-snapshots (últimos 8 pontos de restauração).
- **Empacotamento:** `npm run build` gera `dist/` e `npm run android:prepare` copia o bundle para `android/app/src/main/assets/www/`. A cópia em arquivo único `dist/sisifo-treino-offline.html` é gerada apenas como artefato secundário de contingência.

## Comandos de desenvolvimento e CI (Node >= 20)

> Os comandos de servidor local (`npm run dev`) e testes em navegador (`npm run test:e2e`) existem **exclusivamente para desenvolvimento e validação em CI** — o produto final é apenas o APK Android.

```bash
npm run dev              # Preview local em navegador (apenas desenvolvimento)
npm run lint:check       # Valida sintaxe JS, JSONs, precache SW e zero URLs externas
npm test                 # Testes unitários (node:test)
npm run build            # Gera dist/ e a cópia secundária dist/sisifo-treino-offline.html
npm run android:prepare  # Copia dist/ e ícones para android/
npm run test:e2e         # Testes E2E em Chrome headless (CI: dist/ + HTML de contingência)
```

## Instalação e atualização no Android

1. Baixe `sisifo-treino.apk` na página de **Releases** do GitHub e instale no celular.
2. Com o repositório público, o próprio aplicativo verifica automaticamente novas Releases ao abrir com internet (ou pelo botão **Verificar atualização** em Configurações), baixa o APK e abre o instalador do Android em 1 toque.
3. Para que o Android atualize sempre por cima preservando seus dados locais, mantenha a mesma keystore fixa configurada nos Secrets do repositório.

## Documentação técnica

- [AGENTS.md](./AGENTS.md)
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)
- [docs/DATA_MODEL.md](./docs/DATA_MODEL.md)
- [docs/DEPLOY.md](./docs/DEPLOY.md)
