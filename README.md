# Sísifo Treino

Diário pessoal de treinos de academia **100% offline para Android e iOS**, desenvolvido em **React Native (Expo SDK 52 + TypeScript)**.

## Funcionalidades principais

- **Modo treino:** registro rápido de carga/reps/tempo sem perda de foco, tipos de série (Normal, Aquecimento, Drop-set, Falha), gerador de aquecimento, calculadora de anilhas, RIR/RPE, notas fixadas por exercício, sugestão de sobrecarga progressiva, troca/adição de exercício no meio do treino, treino livre e cronômetro de descanso persistente com notificações locais.

- **Fichas e catálogo:** múltiplas fichas, reordenação de exercícios, catálogo com 84 exercícios em português (guia passo a passo, animação SVG e mapa muscular anatômico).

- **Histórico e evolução:** calendário mensal, streak semanal, volume semanal por músculo com mapa de calor interativo, gráficos SVG de 1RM estimado (Epley/Brzycki), carga e volume, quadro de recordes pessoais (PRs e Rep Maxes), peso/medidas corporais com média móvel de 7 dias e força relativa.

- **Primeiros passos e Changelog:** tour guiado interativo de 7 passos e tela offline de histórico de versões.

- **Backup e portabilidade:** armazenamento local (`AsyncStorage`), cofre local de auto-snapshots (últimos 8 pontos), backup/mesclagem JSON e importação/exportação CSV compatível com Strong e Hevy.

## Arquitetura

- **React Native + Expo CNG (`App.tsx`, `app.config.ts`):** base única em TypeScript (`strict: true`) compilada nativamente para **Android e iOS** via `expo prebuild`.
- **Camadas (`src/`):** `screens/` (telas), `navigation/` (React Navigation Bottom Tabs + Stack), `components/` (UI base, SVGs anatômicos, gráficos e 10 modais), `services/` (sessão ativa, descanso, backup, tour e atualizador), `core/` (store Pub/Sub, storage, migração v1→v2, catálogo e changelog) e `utils/` (funções puras).
- **Módulos nativos Android (`plugins/`):**
  - `LegacyWebViewMigratorModule.kt`: migra silenciosamente na 1ª abertura os treinos, histórico e snapshots da versão `v1.x` (WebView `IndexedDB`/`localStorage` em `appassets.androidplatform.net`) para o `AsyncStorage` da `v2.0.0`, sem apagar os dados originais.
  - `SisifoUpdaterModule.kt` + `ApkUpdater.java`: verifica novas Releases públicas no GitHub (silenciosamente ao abrir e sob demanda), baixa `sisifo-treino.apk` e abre o instalador do Android mantendo os dados locais.

## Comandos (Node >= 20)

```bash
npm ci                   # Instala dependências
npm run start            # Metro bundler (Expo)
npm run typecheck        # Verificação TypeScript strict (tsc --noEmit)
npm run lint:check       # Valida scripts/plugins, ausência de emojis e arquivos nativos
npm test                 # Testes unitários e de telas (Jest + Testing Library)
npm run prebuild:android # Gera projeto nativo Android via Config Plugin
npm run prebuild:ios     # Gera projeto nativo iOS (macOS/Xcode)
```

## Instalação e atualização no Android

1. Baixe `sisifo-treino.apk` na página de **Releases** do GitHub e instale no celular.
2. Celulares já com a `v1.x` (WebView) atualizam por cima (`com.sisifo.treino` + mesma keystore fixa) e migram automaticamente todos os treinos, histórico e snapshots para a `v2.0.0` na primeira abertura.
3. A partir da `v1.6.0+`, o próprio aplicativo verifica automaticamente novas Releases ao abrir com internet (ou pelo botão **Verificar atualização** em Configurações), baixa o APK e abre o instalador do Android.

## Documentação técnica

- [AGENTS.md](./AGENTS.md)
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)
- [docs/DATA_MODEL.md](./docs/DATA_MODEL.md)
- [docs/DEPLOY.md](./docs/DEPLOY.md)
