# Deploy na Vercel, APK Android (TWA), CI/CD e Atualização 1-Clique

## 1. Como funciona a atualização 1-clique (no PWA e no APK Android)

1. Você sobe alterações na branch `main` do GitHub.
2. A **Vercel** executa `npm run build` (`scripts/build.mjs`), que:
   - Gera `dist/version.json` com uma versão única (`1.0.0+<hash-curto>` e timestamp).
   - Injeta `window.__SISIFO_TREINO_VERSION__` e `window.__SISIFO_TREINO_BUILT_AT__` em `dist/index.html` (separando versão instalada da versão remota).
   - Atualiza `APP_VERSION` / `CACHE_NAME` dentro de `dist/sw.js`.
   - Copia `.well-known/assetlinks.json` e ícones PNG (`192`, `512`, `maskable-512`) para `dist/`.
   - Gera `dist/sisifo-treino-offline.html` (cópia em arquivo único).
3. No celular (tanto instalado pelo Chrome quanto pelo **APK Android TWA**), basta tocar em **Configurações → ↻ Buscar e instalar atualizações** (ou no banner no topo quando surgir):
   - O app consulta `version.json` sem cache e dispara `reg.update()`.
   - Aguarda o Service Worker baixar todos os novos arquivos em `installing → waiting`.
   - Salva o estado atual antes do reload, aplica `SKIP_WAITING` e recarrega na versão nova preservando **100% dos seus treinos, fichas, histórico e cofre de snapshots** (IndexedDB + localStorage nunca são apagados).

---

## 2. Automação completa: Releases, Changelog, GitHub Packages e APK Android

O repositório possui um pipeline unificado em `.github/workflows/release.yml` (que reutiliza `.github/workflows/build-apk.yml`) movido por **Conventional Commits**, sem nenhuma dependência npm adicional.

### Como funciona a cada `git push` na `main`
1. O script `scripts/release-notes.mjs` analisa os commits desde a última tag `v*`:
   - `feat!:` ou `BREAKING CHANGE:` → incrementa **major** (`v2.0.0`)
   - `feat:` → incrementa **minor** (`v1.1.0`)
   - `fix:`, `perf:`, `refactor:`, `style:` → incrementa **patch** (`v1.0.1`)
   - Apenas `docs:` / `chore:` / `ci:` / `test:` → não gera release desnecessária (ou inclua `[skip release]` no commit para pular explicitamente).
2. Quando há mudanças liberáveis (ou quando você dispara manualmente em **Actions → Release Automática → Run workflow**):
   - Roda `npm run lint:check`, `npm test`, `npm run build` e `npm run test:e2e`.
   - Atualiza `package.json`, `twa-manifest.json` (`appVersionName` + `appVersionCode` crescente `major*10000 + minor*100 + patch`) e `CHANGELOG.md`, criando o commit `chore(release): vX.Y.Z [skip ci]` e a tag `vX.Y.Z`.
   - Compila e assina o **APK Android (TWA)** automaticamente.
   - Publica o pacote versionado **`@gustaaragao/sisifo-treino`** na aba **GitHub Packages** (usando apenas `GITHUB_TOKEN`, zero secrets extras).
   - Cria a **GitHub Release `vX.Y.Z`** com changelog categorizado e todos os arquivos prontos para download:
     - `sisifo-treino-vX.Y.Z.apk` e `sisifo-treino.apk` *(link fixo para a última versão: `https://github.com/gustaaragao/sisifo-treino/releases/latest/download/sisifo-treino.apk`)*
     - `sisifo-treino-offline-vX.Y.Z.html` e `sisifo-treino-offline.html`
     - `sisifo-treino-pwa-vX.Y.Z.zip` e `sisifo-treino-pwa-vX.Y.Z.tar.gz`
     - `SHA256SUMS.txt`

### Pré-visualizar a próxima release localmente
```bash
npm run release:preview
```

### Passo único para o APK abrir em tela cheia (sem barra do Chrome)

#### Passo 1 — Gerar a Keystore fixa (apenas 1 vez no seu computador)
```bash
keytool -genkeypair -v -keystore android.keystore -alias sisifo-release \
  -keyalg RSA -keysize 2048 -validity 10000

# Copie o fingerprint SHA256 exibido:
keytool -list -v -keystore android.keystore -alias sisifo-release | grep SHA256

# Converta para Base64 (para colar no GitHub Secrets):
base64 -w 0 android.keystore
```
> Guarde `android.keystore` em local seguro (o `.gitignore` já impede enviá-lo ao Git).

#### Passo 2 — Publicar o SHA-256 em `.well-known/assetlinks.json`
Substitua `SUBSTITUIR_PELO_SHA256_DA_KEYSTORE_RELEASE` em `.well-known/assetlinks.json` pelo SHA-256 obtido acima e faça push para a `main`. Isso permite que o APK abra em **tela cheia sem barra de endereço do Chrome**.

#### Passo 3 — Configurar os Secrets no GitHub
Em **Settings → Secrets and variables → Actions** do repositório, cadastre:
- `ANDROID_KEYSTORE_BASE64`: saída do `base64 -w 0 android.keystore`
- `ANDROID_KEYSTORE_PASSWORD`: senha da keystore
- `ANDROID_KEY_ALIAS`: `sisifo-release`
- `ANDROID_KEY_PASSWORD`: senha da chave

*(Se os secrets ainda não forem cadastrados, o workflow gera uma keystore temporária para teste — o APK funciona, mas exibirá a barra de URL do Chrome até configurar a keystore fixa + `assetlinks.json`.)*

> **Importante (Permissões no GitHub):** garanta em **Settings → Actions → General → Workflow permissions** que a opção **Read and write permissions** esteja habilitada (ou que o token tenha `contents: write` e `packages: write`, já declarados em `.github/workflows/release.yml`).

---

## 3. Deploy automático na Vercel (`https://sisifo-treino.vercel.app`)
1. Conecte o repositório na [vercel.com](https://vercel.com) com o nome `sisifo-treino`.
2. A Vercel lê `vercel.json` automaticamente (`Build Command: npm run build`, `Output Directory: dist`).

## 4. Como extrair a cópia em arquivo único offline (`.html`)
1. **No celular:** **Configurações → Aplicativo, APK e Atualizações → ⬇ Cópia offline (.html)**.
2. **No GitHub Actions:** artefato `sisifo-treino-offline-html` do workflow **CI**.
3. **Localmente:** rode `npm run build` e use `dist/sisifo-treino-offline.html`.
