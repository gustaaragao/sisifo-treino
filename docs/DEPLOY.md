# Build APK Android, iOS, Releases e Atualização `v1.x → v2.0.0`

## 1. Atualização Automática dos Celulares `v1.x` → `v2.0.0` (Android)
Para que todos os celulares com `v1.6.x`/`v1.7.0` recebam a **`v2.0.0`** automaticamente **sem perder treinos**:
1. **`applicationId` idêntico:** `com.sisifo.treino` (configurado em `app.config.ts`).
2. **`versionCode` crescente:** `2.0.0` → **`20000`** (`> 10700` da `v1.7.0`).
3. **Mesma keystore fixa:** o workflow `.github/workflows/build-apk.yml` assina o APK gerado pelo Gradle/Expo com os mesmos GitHub Secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`).
4. **Migração silenciosa:** ao abrir a `v2.0.0` pela primeira vez, `LegacyWebViewMigratorModule.kt` extrai automaticamente os dados do `IndexedDB`/`localStorage` da WebView antiga para o `AsyncStorage`.

## 2. Build Android via Expo Prebuild + GitHub Actions
O projeto usa **Expo CNG (Prebuild)**: as pastas `android/` e `ios/` não são versionadas e são geradas determinísticamente por `expo prebuild` + `plugins/withSisifoAndroid.js`.

### Pipeline automático (`.github/workflows/release.yml`)
1. `plan`: valida `npm ci`, `npm run lint:check`, `npm run typecheck`, `npm test` e analisa Conventional Commits desde a última tag (`feat!:` → bump **major** `v2.0.0`).
2. `prepare-release`: atualiza `package.json`, `CHANGELOG.md` e `src/core/changelog-data.ts`, cria commit `chore(release): vX.Y.Z [skip ci]` e tag `vX.Y.Z`.
3. `build-apk`: executa `RELEASE_VERSION` + `ANDROID_VERSION_CODE` + `npx expo prebuild --platform android --clean --no-install`, compila `./gradlew assembleRelease --no-daemon`, faz `zipalign` + `apksigner` e publica `sisifo-treino.apk`.
4. `publish-release`: cria a GitHub Release com `sisifo-treino-vX.Y.Z.apk`, `sisifo-treino.apk` e `SHA256SUMS.txt`.

### Build de teste manual em branch
```bash
gh workflow run build-apk.yml --ref feat/react-native-v2 \
  -f version_name=2.0.0 -f version_code=20000 -f git_ref=feat/react-native-v2 -f publish_release=false
```

## 3. Build iOS (macOS / Xcode / EAS)
Com a migração para React Native (Expo SDK 52), o projeto está pronto para iOS (`bundleIdentifier: com.sisifo.treino`):
```bash
npm ci
npm run prebuild:ios
npx expo run:ios
```
Para distribuição TestFlight/App Store, recomenda-se usar Xcode em macOS ou EAS Build.
