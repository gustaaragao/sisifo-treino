# Deploy na Vercel, CI/CD e Atualização Offline no Celular

## 1. Como funciona a atualização automática do app offline no celular

1. Você sobe alterações na branch `main` do GitHub.
2. A **Vercel** (conectada diretamente ao repositório) executa `npm run build` conforme configurado em `vercel.json`, que:
   - Gera `dist/version.json` com uma versão única (`1.0.0+<hash-curto>` e timestamp).
   - Atualiza automaticamente o `CACHE_NAME` dentro de `dist/sw.js` com essa mesma versão.
   - Gera também `dist/meus-treinos-offline.html` (cópia em arquivo único para extração offline).
3. Graças aos cabeçalhos configurados em `vercel.json`, `sw.js`, `version.json` e `index.html` nunca ficam presos em cache HTTP antigo (`Cache-Control: no-cache, no-store, must-revalidate`).
4. Quando você abre o PWA instalado no celular (com internet), o Service Worker detecta a nova versão em segundo plano, baixa todos os novos arquivos para o cache offline e exibe o banner **"Nova versão disponível — Atualizar"** (sem interromper se você estiver no meio de um treino!).
5. Ao tocar em **Atualizar**, o app recarrega com a nova versão mantendo **100% dos seus treinos e histórico** (salvos no IndexedDB/localStorage). Em modo avião na academia, o app abre instantaneamente da nova versão em cache.

## 2. Deploy automático na Vercel (integração nativa com GitHub)
1. Suba este repositório para o GitHub.
2. Acesse [vercel.com](https://vercel.com), clique em **Add New Project** e importe o repositório.
3. A Vercel lê automaticamente o `vercel.json` (sem precisar configurar secrets):
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. A cada `git push` na `main`, o GitHub Actions (`.github/workflows/ci.yml`) roda os testes/validações e a Vercel publica automaticamente em produção (e cria previews em PRs).

## 3. Como extrair o aplicativo em arquivo único offline
Você tem 3 formas de obter a versão mais recente de `meus-treinos-offline.html`:
1. **Direto no celular (pelo app na Vercel):** abra **Ajustes → Backup e Offline → Baixar cópia offline (.html)**.
2. **Pelo GitHub Actions:** em qualquer execução do workflow **CI**, baixe o artefato `meus-treinos-offline-html`.
3. **Localmente no computador:** rode `npm run build` (ou `npm run build:offline`) e pegue o arquivo em `dist/meus-treinos-offline.html`.
