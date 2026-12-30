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

## 2. Como gerar o APK Android (`sisifo-treino.apk`) via GitHub Actions

O projeto usa **TWA (Trusted Web Activity)** via **Bubblewrap CLI** no workflow `.github/workflows/build-apk.yml` — zero dependências adicionais no `package.json`, APK ultraleve (~2 MB) e com atualização automática da interface/lógica direto pela Vercel sem precisar reinstalar o APK.

### Passo 1 — Gerar a Keystore fixa (apenas 1 vez no seu computador)
```bash
keytool -genkeypair -v -keystore android.keystore -alias sisifo-release \
  -keyalg RSA -keysize 2048 -validity 10000

# Copie o fingerprint SHA256 exibido:
keytool -list -v -keystore android.keystore -alias sisifo-release | grep SHA256

# Converta para Base64 (para colar no GitHub Secrets):
base64 -w 0 android.keystore
```
> Guarde `android.keystore` em local seguro (o `.gitignore` já impede enviá-lo ao Git).

### Passo 2 — Publicar o SHA-256 em `.well-known/assetlinks.json`
Substitua `SUBSTITUIR_PELO_SHA256_DA_KEYSTORE_RELEASE` em `.well-known/assetlinks.json` pelo SHA-256 obtido acima e faça push para a `main`. Isso permite que o APK abra em **tela cheia sem barra de endereço do Chrome**.

### Passo 3 — Configurar os Secrets no GitHub
Em **Settings → Secrets and variables → Actions** do repositório, cadastre:
- `ANDROID_KEYSTORE_BASE64`: saída do `base64 -w 0 android.keystore`
- `ANDROID_KEYSTORE_PASSWORD`: senha da keystore
- `ANDROID_KEY_ALIAS`: `sisifo-release`
- `ANDROID_KEY_PASSWORD`: senha da chave

*(Se os secrets ainda não forem cadastrados, o workflow gera uma keystore temporária para teste — o APK funciona, mas exibirá a barra de URL do Chrome até configurar a keystore fixa + `assetlinks.json`.)*

### Passo 4 — Baixar o APK no celular
1. No GitHub, abra a aba **Actions → Build Android APK (TWA) → Run workflow** (ou crie uma tag `git tag v1.0.0 && git push --tags`).
2. Ao finalizar, o arquivo **`sisifo-treino.apk`** estará disponível em **Releases** para download direto no celular (1 toque) e também nos artefatos do workflow.
3. Depois de instalado no Android, novas alterações web publicadas na Vercel serão aplicadas diretamente pelo botão **↻ Buscar e instalar atualizações** dentro do app!

---

## 3. Deploy automático na Vercel (`https://sisifo-treino.vercel.app`)
1. Conecte o repositório na [vercel.com](https://vercel.com) com o nome `sisifo-treino`.
2. A Vercel lê `vercel.json` automaticamente (`Build Command: npm run build`, `Output Directory: dist`).

## 4. Como extrair a cópia em arquivo único offline (`.html`)
1. **No celular:** **Configurações → Aplicativo, APK e Atualizações → ⬇ Cópia offline (.html)**.
2. **No GitHub Actions:** artefato `sisifo-treino-offline-html` do workflow **CI**.
3. **Localmente:** rode `npm run build` e use `dist/sisifo-treino-offline.html`.
