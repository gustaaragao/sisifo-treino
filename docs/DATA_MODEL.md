# Modelo de Dados e Invariantes — Sísifo Treino v2.0

Os dados do aplicativo são armazenados localmente no celular (**Android e iOS**) via **`AsyncStorage`**:
- `@sisifo/state_v1`: estado raiz (`AppState`)
- `@sisifo/snapshots_v1`: cofre local com até **`8`** snapshots automáticos (`SnapshotEntry[]`)
- `@sisifo/rest_timer_v1`: estado persistido do cronômetro de descanso
- `@sisifo/v2_legacy_migrated`: flag idempotente da migração única `v1.x WebView → v2.0.0`

## 1. Estrutura Raiz (`AppState`)

```json
{
  "version": 2,
  "activePlanId": "plan_default_ppl_ul",
  "plans": [],
  "exerciseLibrary": [],
  "sessions": [],
  "bodyMetrics": [],
  "activeSession": null,
  "settings": {
    "unit": "kg",
    "weightStep": 2.5,
    "defaultRest": 90,
    "effortScale": "rir",
    "oneRepMaxFormula": "epley",
    "keepScreenOn": true,
    "soundEnabled": true,
    "vibrationEnabled": true,
    "onboardingCompleted": false,
    "lastBackupAt": null
  }
}
```

## 2. Catálogo Estático e Portabilidade
- O catálogo curado de **84 exercícios** reside em `src/core/exercise-catalog.ts` (read-only, não duplicado em storage nem em backups JSON).
- `src/core/changelog-data.ts` é sincronizado automaticamente a partir de `CHANGELOG.md` pelo script `scripts/release-notes.mjs` durante cada release.
- Backups JSON seguem o envelope v2 (`{ app, schemaVersion: 2, exportedAt, summary, data }`), mantendo 100% de compatibilidade com backups exportados pelas versões `v1.x`.
- Planilhas CSV suportam exportação/importação com **Strong**, **Hevy** e **Sísifo Treino**.

## 3. Migração `v1.x` (WebView) → `v2.0.0` (React Native)
- Na 1ª abertura no Android, caso `@sisifo/state_v1` esteja vazio, o migrador lê `IndexedDB` (`SisifoTreinoDB`) e `localStorage` (`sisifo_treino_state_v1`, `sisifo_treino_snapshots_v1`, `sisifo_rest_timer_v1`, `meus_treinos_app_state_v1`).
- Prioridade: `indexeddb > localstorage > legacy_localstorage`.
- Usuários com sessões existentes recebem `settings.onboardingCompleted = true` automaticamente (se ausente); novos usuários recebem `false`.
- Todos os tipos TypeScript residem em `src/types/models.ts`.
