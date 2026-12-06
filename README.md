# Meus Treinos — Diário de Academia (PWA Offline)

Aplicativo web mobile-first (PWA) em **arquivo único (`index.html`)**, feito em HTML, CSS e JavaScript puro, 100% offline e sem dependências externas.

## Funcionalidades

- **Tela inicial (Hoje):** destaca o treino do dia da semana com botão **Iniciar treino**, resumo semanal e seleção manual de qualquer outro treino.
- **Modo treino:** botões grandes (`>= 44px`) pensados para uso com uma mão, incremento configurável (`1` / `2,5` / `5`), pré-preenchimento com os valores da última vez, detecção automática de recordes pessoais (**🏆 PR**), cronômetro de descanso com som/vibração, cronômetro local para exercícios de tempo (prancha/cardio), adicionar/remover séries na hora e salvamento automático a cada série.
- **Fichas e exercícios:** crie, edite, duplique e exclua treinos; salve múltiplas **fichas** completas; associe dias da semana; reordene exercícios arrastando (`⠿`) ou com botões `↑`/`↓`; biblioteca reutilizável com autocompletar.
- **Histórico e evolução:** resumo semanal (feitos × planejados e volume), histórico com visualização/edição/exclusão e gráficos de linha em **SVG puro** (maior carga e volume ao longo do tempo).
- **Configurações e backup:** unidade `kg`/`lb`, passo de carga, descanso padrão, som/vibração com teste, **exportar/importar backup em JSON** e limpeza com confirmação.
- **Plano inicial pré-carregado:** ficha Upper/Lower 6x + Domingo de descanso pronta para usar e editar.

## Como abrir no celular e instalar na tela inicial

1. **Hospedagem rápida (recomendado para instalar como PWA):** publique `index.html` no **GitHub Pages**, **Netlify Drop** ou rode um servidor local na mesma rede Wi-Fi (`python3 -m http.server 8000` e acesse `http://SEU-IP:8000`).
2. **Android (Chrome):** abra o link no Chrome, toque no menu **⋮** → **Instalar aplicativo** (ou **Adicionar à tela inicial**).
3. **iPhone / iPad (Safari):** abra o link no Safari, toque no botão **Compartilhar** (quadrado com seta para cima) → **Adicionar à Tela de Início** → **Adicionar**.
4. **Uso direto via arquivo local:** você também pode enviar o `index.html` para o celular e abri-lo no navegador, lembrando que a instalação como PWA na tela inicial funciona melhor via HTTPS (ex.: GitHub Pages).
