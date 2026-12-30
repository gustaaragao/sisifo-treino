# Sísifo Treino

Diário pessoal de treinos de academia, mobile-first e 100% offline, empacotado como APK Android nativo (WebView com assets embutidos) e cópia extraível em HTML único. Feito em HTML, CSS e JavaScript Vanilla (ES Modules + Web Components), sem frameworks nem dependências npm.

## Funcionalidades principais

- **Modo treino:** registro rápido de carga/reps/tempo sem perda de foco, tipos de série (Normal, Aquecimento, Drop-set, Falha), gerador de aquecimento, calculadora de anilhas, RIR/RPE, notas fixadas por exercício, sugestão de sobrecarga progressiva, troca/adição de exercício no meio do treino, treino livre e cronômetro de descanso persistente com notificação nativa e tela acesa no Android.
- **Fichas e catálogo:** múltiplas fichas, reordenação por arraste, catálogo com 84 exercícios em português (guia passo a passo, animação SVG e mapa muscular).
- **Histórico e evolução:** calendário mensal, streak semanal, volume semanal por músculo com mapa de calor interativo, gráficos SVG de 1RM estimado (Epley/Brzycki), carga e volume, quadro de recordes pessoais (PRs e Rep Maxes), peso/medidas corporais com média móvel de 7 dias e força relativa.
- **Backup e portabilidade:** persistência dupla (`IndexedDB` + `localStorage`), cofre local de auto-snapshots, backup/mesclagem JSON e importação/exportação CSV compatível com Strong e Hevy.

## Comandos (Node >= 20)

```bash
npm run dev              # Servidor local em http://localhost:8000
npm run lint:check       # Valida sintaxe JS, JSONs, precache SW e zero URLs externas
npm test                 # Testes unitários (node:test)
npm run build            # Gera dist/ e dist/sisifo-treino-offline.html
npm run android:prepare  # Copia dist/ e ícones para android/
npm run test:e2e         # Testes E2E em Chrome headless (dist/ + HTML offline)
```

## Instalação e atualização no Android

1. Baixe `sisifo-treino.apk` na página de **Releases** do GitHub e instale no celular.
2. Com o repositório público, o próprio aplicativo verifica automaticamente novas Releases ao abrir com internet (ou pelo botão **Verificar atualização** em Configurações), baixa o APK e abre o instalador do Android em 1 toque.
3. Para que o Android atualize sempre por cima preservando seus dados locais, mantenha a mesma keystore fixa configurada nos Secrets do repositório.

## Documentação técnica

- [AGENTS.md](./AGENTS.md)
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)
- [docs/DATA_MODEL.md](./docs/DATA_MODEL.md)
- [docs/CONVENTIONS.md](./docs/CONVENTIONS.md)
- [docs/DEPLOY.md](./docs/DEPLOY.md)
