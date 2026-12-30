# Changelog — Sísifo Treino

Todas as mudanças notáveis deste projeto são documentadas automaticamente aqui.

## v2.0.0 (2026-12-30)

> Alterações desde `v1.7.0`.

### Mudanças incompatíveis
- migrar base e camada de domínio para React Native (Expo + TypeScript) (`67fb943`)

### Novidades
- **rn:** migrar telas, navegação e App.tsx para React Native (`6415a40`)
- **rn:** adicionar componentes de UI, SVGs anatômicos, animações e barras globais (`6e513b1`)
- **rn:** migrar os 10 modais e index para React Native + TypeScript (`40dd669`)
- **rn:** adicionar plugin Android nativo, migrador v1->v2, updater e workflows CI/CD (`e498178`)

### Correções
- **migration:** preservar flag de retry ao ir para background ou concluir onboarding (`a903631`)
- **migration:** permitir retry após timeout/erro na migração v1.x -> v2.0 (`4993637`)

### Manutenção e Documentação
- **rn:** adicionar suíte Jest/RNTL, alinhar props e atualizar documentação v2.0 (`2fbfa36`)
- Merge feat/rn-screens (`392b5cf`)
- Merge feat/rn-modals (`7814c53`)
- Merge feat/rn-ui-components (`c1b95d3`)
- Merge feat/rn-native-ci (`10f966d`)

## v1.7.0 (2026-12-30)

> Alterações desde `v1.6.1`.

### ✨ Novidades
- **onboarding:** adiciona Getting Started interativo com tour guiado (`17ea850`)
- **changelog:** adicionar tela offline de histórico de atualizações (`5b29933`)

### 🐛 Correções
- **integration:** ajustar botões de ajustes, ordem do E2E e teste para v1.7.0 (`4b4f162`)
- **onboarding:** corrigir posicionamento e visibilidade dos botões no mobile (`c48c1fa`)
- **qa:** ajustar ações de ficha em 320px e alvos de 44px (`513b37a`)
- **review:** melhorar largura do stepper, eixo X do gráfico, a11y e E2E mobile (`7dc1181`)
- **review:** sincronizar changelog-data no release e ajustes de revisão (`69910fc`)
- **ui:** corrige responsividade e usabilidade mobile (320px-430px) (`ecbd9e0`)

### 🔧 Manutenção e Documentação
- Merge branch 'feat/interactive-getting-started' (`92a7dab`)
- Merge branch 'feat/changelog-screen' (`a554ec5`)
- Merge branch 'fix/mobile-responsiveness' (`6a0fe85`)
- Merge branch 'chore/repo-cleanup' (`862ed71`)
- deixar explícito foco exclusivo mobile Android na documentação (`91dfe1e`)
- **repo:** remover documentos obsoletos, arquivos não usados e código/CSS morto (`23ba741`)
- **e2e:** adiciona auditoria de viewports mobile (320px, 360px, 390px) (`5436cd1`)
- **changelog:** cobrir dados, filtros, parser e fluxo E2E do changelog (`0cfbed0`)
- **readme:** simplificar descrição e espaçar lista de funcionalidades (`4593ab1`)

## v1.6.1 (2026-12-30)

> Alterações desde `v1.6.0`.

### 🔧 Manutenção e Documentação
- adicionando package-lock.json (`4f1f0a5`)
- **e2e:** aguardar renderização antes de clicar para evitar flakiness no CI (`113b3e6`)

## v1.6.0 (2026-12-30)

> Alterações desde `v1.5.1`.

### ✨ Novidades
- **android:** adicionar atualizador online de APK via GitHub Releases (`541a92b`)

## v1.5.1 (2026-12-30)

> Alterações desde `v1.5.0`.

### 🐛 Correções
- **qa:** preservar timestamp ao editar sessão e mapear músculos compostos no swap (`767c984`)

### ⚡ Melhorias e Visual
- **ui:** remover emojis da aplicação e simplificar README (`f0ec1fa`)
- **settings:** enxugar tela de configurações com seções expansíveis (`b30e2c3`)

## v1.5.0 (2026-12-30)

> Alterações desde `v1.4.0`.

### ✨ Novidades
- **android:** adicionar tela acesa no treino, notificação de descanso em segundo plano, haptics e CSV (`ff23fa6`)
- **tracking:** adicionar peso e medidas corporais, força relativa e importação CSV (`3830db0`)
- **analytics:** adicionar 1RM estimado, quadro de PRs, calendário mensal e streak semanal (`6391779`)
- **analytics:** adicionar volume semanal por grupo muscular com heatmap interativo (`fb38807`)
- **workout:** adicionar RIR/RPE, notas fixadas, referência por série e sugestão de progressão (`bb3c3b1`)
- **workout:** adicionar calculadora de anilhas e flexibilidade no treino ativo (`b8bba20`)
- **workout:** adicionar tipos de série (W/D/F), gerador de aquecimento e timer persistente (`ec134fc`)

### 🐛 Correções
- **review:** corrigir achados das revisões Web e Android antes do merge (`c06ef53`)

### 🔧 Manutenção e Documentação
- Merge branch 'feat/competitor-features' (`6c97de2`)
- Merge branch 'main' into feat/competitor-features (`be7ac78`)

## v1.4.0 (2026-12-30)

> Alterações desde `v1.3.0`.

### ✨ Novidades
- **android:** migrar APK para WebView 100% offline e remover deploy Vercel/TWA (`8cbce65`)

## v1.3.0 (2026-12-30)

> Alterações desde `v1.2.0`.

### ✨ Novidades
- **plans:** migrar ficha salva v1 para PPL + Upper/Lower 5x e exibir dias de descanso (`6f21c1b`)

## v1.2.0 (2026-12-30)

> Alterações desde `v1.1.2`.

### ✨ Novidades
- **plans:** atualizar ficha padrão para PPL + Upper/Lower 5x (Low Volume) (`04f71a9`)
- **catalog:** adicionar remada pronada alta e rosca martelo na polia ao catálogo (`0a8e6d1`)

## v1.1.2 (2026-12-30)

> Alterações desde `v1.1.1`.

### 🐛 Correções
- **ci:** compilar e assinar APK direto com Gradle, zipalign e apksigner (`2ef2687`)

## v1.1.1 (2026-12-30)

> Alterações desde `v1.1.0`.

### 🐛 Correções
- **ci:** corrigir build não-interativo do APK Bubblewrap e remover pacote npm (`bcb1db9`)

## v1.1.0 (2026-12-30)

### ✨ Novidades
- **ci:** automatizar releases, changelog, GitHub Packages e build de APK (`138f888`)
- adicionar empacotamento Android APK (TWA), ícones PNG e CI de build (`362bce7`)
- implementar backup avançado, cofre de auto-snapshots e atualização 1-clique (`fad798d`)
- adicionar catálogo de exercícios com guia visual SVG e mapa muscular (`519f966`)
- renomear app, PWA, storage e bundle offline para sisifo-treino (`d553429`)
- adicionar auto-atualização PWA, versionamento e download de cópia offline (`5fdb491`)
- implementar PWA de treinos offline em arquivo único HTML (`92465c6`)

### ⚡ Melhorias e Visual
- atualizar ícone de Sísifo empurrando a pedra e paleta monocromática em cinza (`211a8b9`)
- aplicar identidade visual e tema Sísifo Treino (basalto e bronze) (`e3e0d78`)
- componentizar UI com Web Components nativos e views desacopladas (`42c317d`)
- criar camadas core (store/storage), utils puros e services (`2d9695f`)
- extrair estilos modulares, assets e configuração PWA (manifest + sw) (`18598f4`)

### 🔧 Manutenção e Documentação
- atualizando frase da home (`0556dd9`)
- remover vercel.json e tornar validação opcional em scripts/check.mjs (`66e45fb`)
- atualizar URL sisifo-treino.vercel.app, testes E2E e CI (`3ab1e7e`)
- remover workflow redundante da Vercel e usar integração nativa via vercel.json (`9145b1d`)
- atualizando texto do index.html (`b2589a6`)
- consolidar PRD em docs/PRD.md e atualizar referência em AGENTS.md (`d4e36a9`)
- adicionar build Vercel, extrator offline HTML, E2E e pipelines GitHub Actions (`dffe3ac`)
- criar documentação arquitetural e de contexto para IA (`e897b65`)
- adicionar testes unitários nativos e atualizar documentação da arquitetura (`3f2b0d8`)
- adicionar README com funcionalidades e guia de instalação mobile (`c95f252`)
- adicionar PRD inicial do aplicativo de treinos (`1914174`)
