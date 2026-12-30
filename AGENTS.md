# AGENTS.md — Guia de Contexto para Agentes de IA

Contexto técnico essencial do **Sísifo Treino** (`com.sisifo.treino`) na arquitetura **v2.0.0 React Native (Expo SDK 52 + TypeScript)** para **Android e iOS**.

## 1. Propósito e Regras Inegociáveis
1. **Mobile nativo 100% offline-first (Android e iOS):** construído em React Native + Expo CNG (`expo prebuild`) com TypeScript `strict: true`. Nenhuma dependência de backend ou conta.
2. **Identidade e atualização in-place obrigatórias:** `android.package` e `ios.bundleIdentifier` devem permanecer **`com.sisifo.treino`**; `versionCode` segue fórmula monotônica SemVer (`major * 10000 + minor * 100 + patch`).
3. **Preservação dos dados v1.x:** o módulo `LegacyWebViewMigratorModule.kt` + `src/core/legacy-migration.ts` migra automaticamente `IndexedDB` (`SisifoTreinoDB`) e `localStorage` da v1.x na 1ª abertura sem apagar os dados originais.
4. **Visual e acessibilidade:** paleta monocromática Pedra/Grafite/Prata (`src/theme/tokens.ts`), **zero emojis na UI**, alvos de toque mínimos de `44px × 44px` (`TOUCH_TARGET`), inputs numéricos com `fontSize: 16`.
5. **Compatibilidade multiplataforma:** APIs Android-only (`SisifoUpdater`, `SisifoLegacyMigrator`) devem estar sempre protegidas por `Platform.OS === 'android'` com fallback/no-op seguro no iOS.
6. **Não commitar pastas geradas:** `/android/`, `/ios/`, `.expo/`, `dist/` e `coverage/` estão no `.gitignore`.

## 2. Estrutura de Diretórios
```text
App.tsx                         -> Root, SafeAreaProvider, KeepAwake, init do store/updater
app.config.ts                   -> Configuração dinâmica Expo (version, versionCode, plugins)
index.ts                        -> Entrypoint registerRootComponent(App)
assets/                         -> Ícones SVG/PNG do app
plugins/
  withSisifoAndroid.js          -> Config Plugin Expo (Manifest, FileProvider, webkit, MainApplication)
  android-native/               -> ApkUpdater.java, SisifoUpdaterModule.kt, LegacyWebViewMigratorModule.kt, legacy-migrator.html
src/
  types/models.ts               -> Tipos centrais TypeScript
  theme/tokens.ts               -> Design tokens monocromáticos
  core/                         -> constants, default-data, exercise-catalog (84), changelog-data, storage, legacy-migration, store
  utils/                        -> id, format, catalog-query, workout-math, changelog, feedback, toast
  services/                     -> rest-timer, workout-session, backup, onboarding-tour, app-updater
  components/                   -> ui/, SVGs (BrandMarkSvg, MuscleMap, ExerciseDemo, LineChart), ExerciseCard, barras e OnboardingTour
  components/modals/            -> 10 modais nativos (bottom sheets)
  screens/                      -> 7 telas (Home, Workout, Plans, WorkoutExercises, History, Settings, Changelog)
  navigation/AppNavigator.tsx   -> React Navigation (Bottom Tabs + Native Stack)
scripts/
  check.mjs                     -> Valida scripts/plugins, ausência de emojis e URLs externas
  release-notes.mjs             -> SemVer, CHANGELOG.md e sincronização de src/core/changelog-data.ts
  generate-icons.mjs            -> Rasterização dos ícones PNG a partir de assets/icon.svg
__tests__/                      -> Suíte Jest + @testing-library/react-native
```

## 3. Verificação Obrigatória Antes de Commit
```bash
npm run lint:check       # Scripts, plugins, zero emojis, zero URLs externas em runtime
npm run typecheck        # tsc --noEmit (strict: true)
npm test                 # Jest + Testing Library
npm run prebuild:android # Valida geração do projeto Android nativo
```

## 4. Documentação Complementar
- Arquitetura: [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)
- Modelo de dados: [docs/DATA_MODEL.md](./docs/DATA_MODEL.md)
- Build APK, Releases e Migração v1→v2: [docs/DEPLOY.md](./docs/DEPLOY.md)
