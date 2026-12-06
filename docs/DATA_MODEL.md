# Modelo de Dados e Invariantes — Sísifo Treino

Este documento descreve o esquema persistido no `IndexedDB` (`SisifoTreinoDB/kv/state`) e espelhado em `localStorage` (`sisifo_treino_state_v1`, com leitura legada de `meus_treinos_app_state_v1`).

## 1. Estrutura Raiz (`AppState`)

```json
{
  "version": 1,
  "activePlanId": "plan_default_ul",
  "plans": [ /* Plan[] */ ],
  "exerciseLibrary": [ /* ExerciseLibraryItem[] */ ],
  "sessions": [ /* WorkoutSession[] */ ],
  "activeSession": null,
  "settings": {
    "unit": "kg",
    "weightStep": 2.5,
    "defaultRest": 90,
    "soundEnabled": true,
    "vibrationEnabled": true
  }
}
```

## 2. Entidades

### `Plan` (Ficha de treino)
- `id` (`string`): identificador único.
- `name` (`string`): nome amigável da ficha (ex.: `"Upper/Lower 6x (Padrão)"`).
- `updatedAt` (`ISOString`): data da última alteração.
- `workouts` (`Workout[]`): lista de treinos pertencentes à ficha.

### `Workout` (Treino)
- `id` (`string`): identificador único.
- `name` (`string`): nome do treino (ex.: `"Upper A (força)"`).
- `days` (`number[]`): dias da semana associados (`0` = Domingo, `1` = Segunda ... `6` = Sábado).
- `notes` (`string`): observações gerais do treino.
- `exercises` (`ExerciseTemplate[]`): lista ordenada de exercícios.

### `ExerciseTemplate` (Exercício planejado)
- `id` (`string`): identificador único.
- `name` (`string`): nome do exercício (usado como chave normalizada case-insensitive para histórico e PRs).
- `type` (`"strength" | "timed"`): define se usa carga+repetições ou duração.
- `sets` (`number`): quantidade planejada de séries (`>= 1`).
- `reps` (`string`): faixa alvo de repetições ou duração (ex.: `"6-8"`, `"10 por perna"`, `"25-35 min"`).
- `durationUnit` (`"s" | "min"`): unidade quando `type === "timed"`.
- `rest` (`number`): tempo de descanso padrão em segundos.
- `notes` (`string`): observações específicas.

### `WorkoutSession` (Sessão concluída) e `ActiveSession` (Sessão em andamento)
- `id`, `workoutId`, `workoutName`, `startedAt` (`ISOString`), `unit` (`"kg" | "lb"`), `notes`.
- `ActiveSession` possui ainda `expandedIndex` (`number`, índice do exercício expandido na UI).
- `WorkoutSession` concluída acrescenta: `finishedAt`, `durationSeconds`, `totalVolume`, `completedSets`, `totalSets`, `prCount`.
- `exercises` (`SessionExercise[]`): snapshot independente da ficha (editar a ficha no futuro nunca corrompe sessões passadas).
  - Cada item contém `sets: SessionSet[]`:
    - `id` (`string`)
    - `weight` (`number`): carga registrada na unidade `session.unit`.
    - `reps` (`number`): repetições realizadas.
    - `duration` (`number`): duração registrada em `durationUnit` (quando `type === "timed"`).
    - `completed` (`boolean`): se a série foi concluída.
    - `prWeight`, `prReps`, `prDuration` (`boolean`): flags de recorde pessoal batido nesta série.

### `BackupPayload` (Exportação/Importação JSON)
```json
{
  "app": "Sísifo Treino",
  "exportedAt": "2026-12-06T12:00:00.000Z",
  "data": { /* AppState */ }
}
```
> `parseBackupJSON()` aceita tanto o envelope `{ data: AppState }` quanto um objeto `AppState` direto, validando a existência de `plans` não vazio.

## 3. Regras de Negócio e Invariantes

1. **Unidades (`kg` ↔ `lb`):** cada sessão armazena a `unit` em que foi registrada. Ao exibir histórico, pré-preencher a próxima sessão, calcular volume semanal, desenhar gráficos ou checar PRs, os valores são convertidos dinamicamente para `settings.unit` (`1 kg = 2.2046226218 lb`, arredondado para `0.5`).
2. **Volume total:** soma de `weight * reps` apenas das séries com `completed === true` em exercícios `type !== "timed"`.
3. **Recordes Pessoais (PR):** só são sinalizados quando já existe histórico concluído anterior para o mesmo exercício (evita falsos PRs na primeira execução):
   - **PR Carga:** `weight > maxHistoricalWeight` com `reps > 0`.
   - **PR Reps:** para carga `> 0`, `reps` superior ao melhor histórico em séries com carga `>= weight` (ou superior ao máximo geral se carga inédita); para peso corporal (`weight === 0`), `reps > maxHistoricalReps`.
   - **PR Tempo:** `durationToSeconds(duration, unit) > maxHistoricalDurationSec`.
4. **Compatibilidade retroativa:** `normalizeState(raw)` em `src/core/store.js` garante valores padrão para qualquer propriedade nova adicionada em versões futuras do app.
