# Arquitetura do Sistema — Sísifo Treino v2.0 (React Native)

Aplicativo **exclusivamente mobile (Android e iOS)**, 100% offline-first, construído em **React Native + Expo SDK 52 (CNG / Prebuild) + TypeScript strict**.

## 1. Camadas Principais

```mermaid
flowchart TD
  APP["App.tsx (SafeArea, KeepAwake, AppState)"] --> NAV["AppNavigator (Bottom Tabs + Stack)"]
  NAV --> SCREENS["src/screens/* (7 telas)"]
  SCREENS --> COMP["src/components/* (UI, SVGs, 10 modais)"]
  SCREENS --> SERV["src/services/* (sessão, descanso, backup, tour, updater)"]
  COMP --> SERV
  SERV --> STORE["src/core/store.ts (Pub/Sub + useAppStore)"]
  SERV --> UTILS["src/utils/* (funções puras)"]
  STORE --> MIG["src/core/legacy-migration.ts (v1 WebView -> v2)"]
  STORE --> STORAGE["src/core/storage.ts (AsyncStorage + Snapshots)"]
  MIG -. "Android 1ª abertura" .-> NAT_MIG["LegacyWebViewMigratorModule.kt"]
  SERV -. "Android releases" .-> NAT_UPD["SisifoUpdaterModule.kt + ApkUpdater.java"]
```

## 2. Persistência Offline e Migração `v1.x → v2.0.0`
- **Armazenamento v2:** `AsyncStorage` (`@sisifo/state_v1`, `@sisifo/snapshots_v1`, `@sisifo/rest_timer_v1`) com Cofre Local de até 8 pontos de restauração.
- **Migração silenciosa automática no Android:** na primeira inicialização da v2.0 (`@sisifo/v2_legacy_migrated !== '1'`), `LegacyWebViewMigratorModule.kt` abre uma `WebView` offscreen na origem antiga `https://appassets.androidplatform.net` carregando `assets/legacy-migrator.html`, lê `IndexedDB` (`SisifoTreinoDB/kv/state` + `snapshots`) e `localStorage` (`sisifo_treino_state_v1`, `sisifo_treino_snapshots_v1`, `sisifo_rest_timer_v1`, `meus_treinos_app_state_v1`), normaliza via `normalizeState()`, grava no `AsyncStorage` junto com um snapshot `v1_to_v2_migration` e **preserva intactos** os dados legados.
- **No iOS:** o migrador e o atualizador APK são no-ops seguros; o usuário pode importar backups JSON/CSV normalmente.

## 3. Recursos Nativos Multiplataforma e Android
- **Multiplataforma (Expo):** `expo-haptics`, `expo-keep-awake`, `expo-notifications`, `expo-file-system`, `expo-sharing`, `expo-document-picker`, `expo-clipboard`, `react-native-svg`.
- **Android nativo (`plugins/withSisifoAndroid.js`):** Config Plugin idempotente que registra `FileProvider`, permissão `REQUEST_INSTALL_PACKAGES`, dependência `androidx.webkit:webkit:1.11.0`, `SisifoUpdaterModule.kt`, `LegacyWebViewMigratorModule.kt`, `ApkUpdater.java` e `legacy-migrator.html`.
- **Atualizador online APK (`ApkUpdater.java`):** verifica novas Releases públicas no GitHub sob demanda e também silenciosamente 2,5s após abrir o app no Android, valida allowlist HTTPS do GitHub, baixa `sisifo-treino.apk` e abre o instalador nativo.
