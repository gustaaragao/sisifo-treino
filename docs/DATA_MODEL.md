# Modelo de Dados e Invariantes — Sísifo Treino

Este documento descreve o esquema persistido **localmente no celular Android** (WebView do aplicativo exclusivamente mobile `com.sisifo.treino`) no `IndexedDB` (`SisifoTreinoDB/kv/state`) e espelhado em `localStorage` (`sisifo_treino_state_v1`, com leitura legada de `meus_treinos_app_state_v1`), com portabilidade via backup JSON/CSV.

## 1. Estrutura Raiz (`AppState`)

```json
{
  "version": 2,
  "activePlanId": "plan_default_ppl_ul",
  "plans": [ /* Plan[] */ ],
  "exerciseLibrary": [ /* ExerciseLibraryItem[] */ ],
  "sessions": [ /* WorkoutSession[] */ ],
  "bodyMetrics": [ /* BodyMetricEntry[] */ ],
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
    "lastBackupAt": null,
    "onboardingCompleted": false
  }
}
```

- `settings.onboardingCompleted` (`boolean`, default `false`): indica se o usuário já concluiu, pulou ou dispensou o Getting Started interativo (tour guiado). Na migração de estados legados em `normalizeState()`, quando ausente (`undefined`), assume `true` se já existirem sessões salvas em `sessions` (evitando exibir o banner para usuários antigos) e `false` para novos usuários.

## 2. Entidades

### `Plan` (Ficha de treino)
- `id` (`string`): identificador único.
- `name` (`string`): nome amigável da ficha (ex.: `"PPL + Upper/Lower 5x (Padrão)"`).
- `updatedAt` (`ISOString`): data da última alteração.
- `restDays` (`Record<number, string>`, opcional): recomendações opcionais de descanso/cardio por dia da semana (`0` = Domingo, `4` = Quinta, etc.), exibidas na Home e em Fichas quando o dia não tem treino de musculação.
- `workouts` (`Workout[]`): lista de treinos pertencentes à ficha.

### `Workout` (Treino)
- `id` (`string`): identificador único.
- `name` (`string`): nome do treino (ex.: `"Push (Peito, Ombros e Tríceps)"`).
- `days` (`number[]`): dias da semana associados (`0` = Domingo, `1` = Segunda ... `6` = Sábado).
- `notes` (`string`): observações gerais do treino.
- `exercises` (`ExerciseTemplate[]`): lista ordenada de exercícios.

### `ExerciseTemplate` (Exercício planejado)
- `id` (`string`): identificador único.
- `catalogId` (`string`, opcional): referência estável a um item do catálogo embutido (`src/core/exercise-catalog.js`).
- `name` (`string`): nome do exercício (usado como chave normalizada case-insensitive para histórico e PRs).
- `primaryMuscle` (`string`, opcional): grupo muscular primário (ex.: `"chest"`, `"lats"`, `"quadriceps"`).
- `secondaryMuscles` (`string[]`, opcional): grupos musculares secundários.
- `equipment` (`string`, opcional): categoria de equipamento (ex.: `"barbell"`, `"dumbbell"`, `"cable"`, `"machine"`, `"none"`).
- `type` (`"strength" | "timed"`): define se usa carga+repetições ou duração.
- `sets` (`number`): quantidade planejada de séries (`>= 1`).
- `reps` (`string`): faixa alvo de repetições ou duração (ex.: `"6-8"`, `"10 por perna"`, `"25-35 min"`).
- `durationUnit` (`"s" | "min"`): unidade quando `type === "timed"`.
- `rest` (`number`): tempo de descanso padrão em segundos.
- `notes` (`string`): observações específicas.

### Catálogo Embutido vs. `exerciseLibrary`
- O catálogo curado (84 exercícios em PT-BR com instruções passo a passo, dicas técnicas, grupos musculares, equipamento e padrão de animação SVG `movementId`) reside como constante estática read-only em `src/core/exercise-catalog.js`. Ele **não** é duplicado em `IndexedDB`/`localStorage` nem nos backups JSON.
- `state.exerciseLibrary` persiste apenas exercícios usados/customizados pelo usuário e suas preferências (`defaultRest`, `type`, `durationUnit`, `pinnedNote` para notas fixas permanentes entre treinos e metadados opcionais). Em tempo de execução, `getMergedExerciseLibrary()` e `resolveExerciseMetadata()` (`src/utils/catalog-query.js`) combinam os dois sem quebrar históricos ou backups v1.

### `BodyMetricEntry` (Peso corporal e medidas biométricas)
- `id` (`string`), `date` (`YYYY-MM-DD`), `weight` (`number`), `unit` (`"kg" | "lb"`).
- Opcionais: `bodyFat` (`number | null`, %), `waist`, `chest`, `arm`, `thigh` (`number | null`, cm) e `notes` (`string`).
- Alimenta a média móvel de 7 dias, variação de 30 dias e o cálculo de **Força Relativa (`1RM / peso corporal`)**.

### `WorkoutSession` (Sessão concluída) e `ActiveSession` (Sessão em andamento)
- `id`, `workoutId`, `workoutName`, `startedAt` (`ISOString`), `unit` (`"kg" | "lb"`), `notes`.
- `ActiveSession` possui ainda `expandedIndex` (`number`, índice do exercício expandido na UI).
- `WorkoutSession` concluída acrescenta: `finishedAt`, `durationSeconds`, `totalVolume`, `completedSets`, `totalSets`, `prCount`.
- `exercises` (`SessionExercise[]`): snapshot independente da ficha (editar a ficha no futuro nunca corrompe sessões passadas).
  - Cada item contém `sets: SessionSet[]`:
    - `id` (`string`)
    - `setType` (`"normal" | "warmup" | "dropset" | "failure"`, default `"normal"`): séries `"warmup"` são excluídas do volume válido, contagem de séries válidas, PRs e histórico "Última vez"; séries `"dropset"` pulam automaticamente o cronômetro de descanso.
    - `weight` (`number`): carga registrada na unidade `session.unit`.
    - `reps` (`number`): repetições realizadas.
    - `duration` (`number`): duração registrada em `durationUnit` (quando `type === "timed"`).
    - `rir` (`number | null`, opcional): repetições na reserva (`0` a `4+`), exibido como `RIR` ou convertido para `RPE` (`10 - rir`) conforme `settings.effortScale`.
    - `completed` (`boolean`): se a série foi concluída.
    - `prWeight`, `prReps`, `prDuration`, `pr1RM` (`boolean`): flags de recorde pessoal batido nesta série.

### `BackupPayload` (Exportação/Importação JSON v2)
```json
{
  "app": "Sísifo Treino",
  "schemaVersion": 2,
  "exportedAt": "2026-12-30T12:00:00.000Z",
  "summary": { "plans": 1, "sessions": 12 },
  "data": { /* AppState */ }
}
```
> `parseBackupJSON()` aceita envelope v1/v2 (`{ data: AppState }`), `AppState` direto, UTF-8 BOM e texto com mensagens ao redor (ex.: colado do WhatsApp). A importação suporta **Mesclar** (`mergeBackupState`, preservando histórico e fichas editadas) ou **Substituir tudo**.

### Cofre Local de Auto-Snapshots (`IndexedDB v2` — store `snapshots`)
- Além do object store principal `kv` (`state`), o banco `SisifoTreinoDB` (v2) mantém o store `snapshots` (`keyPath: "id"`, índice `by_createdAt`) com retenção automática dos últimos **`8` pontos de restauração** (e fallback em `localStorage` chave `sisifo_treino_snapshots_v1` se IndexedDB estiver indisponível).
- Gatilhos automáticos: conclusão de treino (`workout_finish`), antes de importar backup (`before_import`), antes de migração automática de ficha padrão (`before_migration`), antes de restaurar snapshot (`before_restore`) e antes de apagar todos os dados (`before_wipe`, preservando os snapshots para desfazer exclusão acidental).

## 3. Regras de Negócio e Invariantes

1. **Unidades (`kg` ↔ `lb`):** cada sessão armazena a `unit` em que foi registrada. Ao exibir histórico, pré-preencher a próxima sessão, calcular volume semanal, desenhar gráficos ou checar PRs, os valores são convertidos dinamicamente para `settings.unit` (`1 kg = 2.2046226218 lb`, arredondado para `0.5`).
2. **Volume total:** soma de `weight * reps` apenas das séries com `completed === true` em exercícios `type !== "timed"`.
3. **Recordes Pessoais (PR):** só são sinalizados quando já existe histórico concluído anterior para o mesmo exercício (evita falsos PRs na primeira execução):
   - **PR Carga:** `weight > maxHistoricalWeight` com `reps > 0`.
   - **PR Reps:** para carga `> 0`, `reps` superior ao melhor histórico em séries com carga `>= weight` (ou superior ao máximo geral se carga inédita); para peso corporal (`weight === 0`), `reps > maxHistoricalReps`.
   - **PR Tempo:** `durationToSeconds(duration, unit) > maxHistoricalDurationSec`.
4. **Compatibilidade retroativa e migração automática (`v1` → `v2`):** `normalizeState(raw)` em `src/core/store.js` garante valores padrão para qualquer propriedade nova e executa migração única de estados `version: 1` para `version: 2`, garantindo a ficha padrão `PPL + Upper/Lower 5x (Padrão)` (`plan_default_ppl_ul`) como ficha ativa sem perder histórico de sessões nem fichas customizadas (substituindo apenas a ficha legada `plan_default_ul` não editada e salvando snapshot `before_migration` no Cofre Local antes de persistir).
