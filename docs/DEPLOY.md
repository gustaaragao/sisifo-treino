# Build do APK Android (100% Offline), CI/CD e Releases

> **Entregável principal:** o Sísifo Treino é um aplicativo **exclusivamente mobile Android** (`com.sisifo.treino`, APK 100% offline), sem hospedagem web nem versão desktop. O arquivo `sisifo-treino-offline.html` publicado nas Releases é apenas um artefato secundário de contingência.

## 1. Como funciona o APK Android 100% Offline (`com.sisifo.treino`)

O aplicativo Android em `android/` usa **WebView nativa + `androidx.webkit.WebViewAssetLoader`** servindo o bundle compilado (`dist/`) diretamente de dentro do próprio APK (`assets/www/`):

- **Zero dependência de hospedagem web:** o aplicativo funciona 100% offline na academia; a permissão `INTERNET` é usada exclusivamente pelo atualizador nativo (`ApkUpdater.java`) quando o usuário verifica ou baixa novas releases públicas no GitHub.
- **Atualização online dentro do APK (`ApkUpdater.java`):** ao abrir o app com internet (ou tocar em **Verificar atualização** em Configurações), o APK consulta `releases/latest` do repositório público no GitHub, exibe o banner de atualização se houver versão mais nova, baixa `sisifo-treino.apk` validando domínio HTTPS do GitHub e abre o instalador nativo do Android via `FileProvider` + `REQUEST_INSTALL_PACKAGES`.
- **Origem segura virtual (`https://appassets.androidplatform.net`):** permite ES Modules nativos, `IndexedDB`, `localStorage`, Web Audio e `FileProvider` offline.
- **Ponte nativa (`window.SisifoAndroid`):**
  - Compartilhamento nativo de backups JSON/CSV (Google Drive, WhatsApp, Arquivos) via `FileProvider` + `Intent.ACTION_SEND`.
  - Salvamento direto em arquivo (`Intent.ACTION_CREATE_DOCUMENT`) e importação via seletor nativo (`Intent.ACTION_OPEN_DOCUMENT`).
  - Vibração e feedback tátil nativos (`vibrate`, `haptic`), manutenção de tela ligada (`setKeepScreenOn`) e alertas de descanso em segundo plano (`scheduleRestAlert`/`cancelRestAlert` via `AlarmManager` + `RestAlertReceiver`).
  - Atualização automática via GitHub Releases (`checkAppUpdate`/`downloadAndInstallUpdate`).
  - Botão **Voltar** do Android fecha modais/subtelas antes de minimizar o app.
- **Sem cache obsoleto de Service Worker:** ao rodar dentro do APK, o registro de Service Worker é pulado automaticamente, garantindo que instalar uma nova versão do APK carregue na hora os novos arquivos preservando 100% dos dados em `IndexedDB` e `localStorage`.

---

## 2. Automação completa: Releases, Changelog e APK Android

O repositório possui o pipeline unificado em `.github/workflows/release.yml` (que reutiliza `.github/workflows/build-apk.yml`) movido por **Conventional Commits**, sem nenhuma dependência npm adicional.

### Como funciona a cada `git push` na `main`
1. O script `scripts/release-notes.mjs` analisa os commits desde a última tag `v*`:
   - `feat!:` ou `BREAKING CHANGE:` → incrementa **major** (`v2.0.0`)
   - `feat:` → incrementa **minor** (`v1.4.0`)
   - `fix:`, `perf:`, `refactor:`, `style:` → incrementa **patch** (`v1.3.1`)
   - Apenas `docs:` / `chore:` / `ci:` / `test:` → não gera release desnecessária (ou inclua `[skip release]` no commit para pular explicitamente).
2. Quando há mudanças liberáveis (ou via disparo manual em **Actions → Release Automática → Run workflow**):
   - Roda `npm run lint:check`, `npm test`, `npm run build`, `npm run android:prepare` e `npm run test:e2e`.
   - Atualiza `package.json` e `CHANGELOG.md`, criando o commit `chore(release): vX.Y.Z [skip ci]` e a tag `vX.Y.Z`.
   - Embute `dist/` em `android/app/src/main/assets/www/`, compila com Gradle 8.7 + Android SDK 34 e assina o APK com `zipalign` + `apksigner`.
   - Cria a **GitHub Release `vX.Y.Z`** com changelog categorizado e os arquivos prontos para download:
     - `sisifo-treino-vX.Y.Z.apk` e `sisifo-treino.apk` *(link fixo para a última versão: `https://github.com/gustaaragao/sisifo-treino/releases/latest/download/sisifo-treino.apk`)*
     - `sisifo-treino-offline-vX.Y.Z.html` e `sisifo-treino-offline.html` *(cópia secundária de contingência)*
     - `SHA256SUMS.txt`

### Pré-visualizar a próxima release localmente
```bash
npm run release:preview
```

---

## 3. Configurar Keystore fixa (para atualizar o APK por cima sem perder dados)

O Android só permite instalar uma versão nova do APK por cima da anterior (mantendo todos os seus treinos no `IndexedDB`) se ambos os APKs forem assinados com a **mesma keystore**.

#### Passo 1 — Gerar a Keystore fixa (apenas 1 vez no seu computador)
```bash
keytool -genkeypair -v -keystore android.keystore -alias sisifo-release \
  -keyalg RSA -keysize 2048 -validity 10000

# Converta para Base64 (para colar no GitHub Secrets):
base64 -w 0 android.keystore
```
> Guarde `android.keystore` em local seguro (o `.gitignore` já impede enviá-lo ao Git).

#### Passo 2 — Configurar os Secrets no GitHub
Em **Settings → Secrets and variables → Actions** do repositório, cadastre:
- `ANDROID_KEYSTORE_BASE64`: saída do `base64 -w 0 android.keystore`
- `ANDROID_KEYSTORE_PASSWORD`: senha da keystore
- `ANDROID_KEY_ALIAS`: `sisifo-release`
- `ANDROID_KEY_PASSWORD`: senha da chave

*(Se os secrets ainda não forem cadastrados, o workflow gera uma keystore temporária para teste — o APK funciona normalmente, mas será necessário exportar um backup JSON e reinstalar manualmente a cada troca de keystore.)*

---

## 4. Compilar o APK localmente (opcional)
Com Node >= 20, JDK 17, Gradle 8.7 e Android SDK (`ANDROID_HOME`) instalados:
```bash
npm run build
npm run android:prepare
cd android && gradle assembleRelease
```
O APK gerado ficará em `android/app/build/outputs/apk/release/`.
