import type { ChangelogEntry } from '../types/models';

export const CHANGELOG_ENTRIES: readonly ChangelogEntry[] = Object.freeze([
  {
    version: 'v2.0.0',
    date: '2026-12-30',
    previousVersion: 'v1.7.0',
    summary: 'Migrar base e camada de domínio para React Native (Expo + TypeScript).',
    sections: [
      {
        category: 'breaking',
        items: [
          { scope: '', text: 'migrar base e camada de domínio para React Native (Expo + TypeScript)', hash: '67fb943' }
        ]
      },
      {
        category: 'feat',
        items: [
          { scope: 'rn', text: 'migrar telas, navegação e App.tsx para React Native', hash: '6415a40' },
          { scope: 'rn', text: 'adicionar componentes de UI, SVGs anatômicos, animações e barras globais', hash: '6e513b1' },
          { scope: 'rn', text: 'migrar os 10 modais e index para React Native + TypeScript', hash: '40dd669' },
          { scope: 'rn', text: 'adicionar plugin Android nativo, migrador v1->v2, updater e workflows CI/CD', hash: 'e498178' }
        ]
      },
      {
        category: 'fix',
        items: [
          { scope: 'migration', text: 'preservar flag de retry ao ir para background ou concluir onboarding', hash: 'a903631' },
          { scope: 'migration', text: 'permitir retry após timeout/erro na migração v1.x -> v2.0', hash: '4993637' }
        ]
      },
      {
        category: 'maintenance',
        items: [
          { scope: 'rn', text: 'adicionar suíte Jest/RNTL, alinhar props e atualizar documentação v2.0', hash: '2fbfa36' },
          { scope: '', text: 'Merge feat/rn-screens', hash: '392b5cf' },
          { scope: '', text: 'Merge feat/rn-modals', hash: '7814c53' },
          { scope: '', text: 'Merge feat/rn-ui-components', hash: 'c1b95d3' },
          { scope: '', text: 'Merge feat/rn-native-ci', hash: '10f966d' }
        ]
      }
    ]
  },
  {
    version: 'v1.7.0',
    date: '2026-12-30',
    previousVersion: 'v1.6.1',
    summary: 'Adiciona Getting Started interativo com tour guiado.',
    sections: [
      {
        category: 'feat',
        items: [
          { scope: 'onboarding', text: 'adiciona Getting Started interativo com tour guiado', hash: '17ea850' },
          { scope: 'changelog', text: 'adicionar tela offline de histórico de atualizações', hash: '5b29933' }
        ]
      },
      {
        category: 'fix',
        items: [
          { scope: 'integration', text: 'ajustar botões de ajustes, ordem do E2E e teste para v1.7.0', hash: '4b4f162' },
          { scope: 'onboarding', text: 'corrigir posicionamento e visibilidade dos botões no mobile', hash: 'c48c1fa' },
          { scope: 'qa', text: 'ajustar ações de ficha em 320px e alvos de 44px', hash: '513b37a' },
          { scope: 'review', text: 'melhorar largura do stepper, eixo X do gráfico, a11y e E2E mobile', hash: '7dc1181' },
          { scope: 'review', text: 'sincronizar changelog-data no release e ajustes de revisão', hash: '69910fc' },
          { scope: 'ui', text: 'corrige responsividade e usabilidade mobile (320px-430px)', hash: 'ecbd9e0' }
        ]
      },
      {
        category: 'maintenance',
        items: [
          { scope: '', text: 'Merge branch \'feat/interactive-getting-started\'', hash: '92a7dab' },
          { scope: '', text: 'Merge branch \'feat/changelog-screen\'', hash: 'a554ec5' },
          { scope: '', text: 'Merge branch \'fix/mobile-responsiveness\'', hash: '6a0fe85' },
          { scope: '', text: 'Merge branch \'chore/repo-cleanup\'', hash: '862ed71' },
          { scope: '', text: 'deixar explícito foco exclusivo mobile Android na documentação', hash: '91dfe1e' },
          { scope: 'repo', text: 'remover documentos obsoletos, arquivos não usados e código/CSS morto', hash: '23ba741' },
          { scope: 'e2e', text: 'adiciona auditoria de viewports mobile (320px, 360px, 390px)', hash: '5436cd1' },
          { scope: 'changelog', text: 'cobrir dados, filtros, parser e fluxo E2E do changelog', hash: '0cfbed0' },
          { scope: 'readme', text: 'simplificar descrição e espaçar lista de funcionalidades', hash: '4593ab1' }
        ]
      }
    ]
  },
  {
    version: 'v1.6.1',
    date: '2026-12-30',
    previousVersion: 'v1.6.0',
    summary: 'Estabilização dos testes E2E no CI e inclusão do lockfile.',
    sections: [
      {
        category: 'maintenance',
        items: [
          { scope: '', text: 'adicionando package-lock.json', hash: '4f1f0a5' },
          { scope: 'e2e', text: 'aguardar renderização antes de clicar para evitar flakiness no CI', hash: '113b3e6' }
        ]
      }
    ]
  },
  {
    version: 'v1.6.0',
    date: '2026-12-30',
    previousVersion: 'v1.5.1',
    summary: 'Atualizador online de APK direto pelo aplicativo via GitHub Releases.',
    sections: [
      {
        category: 'feat',
        items: [
          { scope: 'android', text: 'adicionar atualizador online de APK via GitHub Releases', hash: '541a92b' }
        ]
      }
    ]
  },
  {
    version: 'v1.5.1',
    date: '2026-12-30',
    previousVersion: 'v1.5.0',
    summary: 'Refinamento visual monocromático, configurações enxutas e correções de QA.',
    sections: [
      {
        category: 'fix',
        items: [
          { scope: 'qa', text: 'preservar timestamp ao editar sessão e mapear músculos compostos no swap', hash: '767c984' }
        ]
      },
      {
        category: 'improve',
        items: [
          { scope: 'ui', text: 'remover emojis da aplicação e simplificar README', hash: 'f0ec1fa' },
          { scope: 'settings', text: 'enxugar tela de configurações com seções expansíveis', hash: 'b30e2c3' }
        ]
      }
    ]
  },
  {
    version: 'v1.5.0',
    date: '2026-12-30',
    previousVersion: 'v1.4.0',
    summary: 'Grande pacote de recursos: RIR/RPE, séries W/D/F, anilhas, heatmap muscular, 1RM, medidas e CSV.',
    sections: [
      {
        category: 'feat',
        items: [
          { scope: 'android', text: 'adicionar tela acesa no treino, notificação de descanso em segundo plano, haptics e CSV', hash: 'ff23fa6' },
          { scope: 'tracking', text: 'adicionar peso e medidas corporais, força relativa e importação CSV', hash: '3830db0' },
          { scope: 'analytics', text: 'adicionar 1RM estimado, quadro de PRs, calendário mensal e streak semanal', hash: '6391779' },
          { scope: 'analytics', text: 'adicionar volume semanal por grupo muscular com heatmap interativo', hash: 'fb38807' },
          { scope: 'workout', text: 'adicionar RIR/RPE, notas fixadas, referência por série e sugestão de progressão', hash: 'bb3c3b1' },
          { scope: 'workout', text: 'adicionar calculadora de anilhas e flexibilidade no treino ativo', hash: 'b8bba20' },
          { scope: 'workout', text: 'adicionar tipos de série (W/D/F), gerador de aquecimento e timer persistente', hash: 'ec134fc' }
        ]
      },
      {
        category: 'fix',
        items: [
          { scope: 'review', text: 'corrigir achados das revisões Web e Android antes do merge', hash: 'c06ef53' }
        ]
      },
      {
        category: 'maintenance',
        items: [
          { scope: '', text: 'Merge branch \'feat/competitor-features\'', hash: '6c97de2' },
          { scope: '', text: 'Merge branch \'main\' into feat/competitor-features', hash: 'be7ac78' }
        ]
      }
    ]
  },
  {
    version: 'v1.4.0',
    date: '2026-12-30',
    previousVersion: 'v1.3.0',
    summary: 'Migração do APK Android para WebView nativa 100% offline.',
    sections: [
      {
        category: 'feat',
        items: [
          { scope: 'android', text: 'migrar APK para WebView 100% offline e remover deploy Vercel/TWA', hash: '8cbce65' }
        ]
      }
    ]
  },
  {
    version: 'v1.3.0',
    date: '2026-12-30',
    previousVersion: 'v1.2.0',
    summary: 'Migração automática da ficha v1 para PPL + Upper/Lower 5x com dias de descanso.',
    sections: [
      {
        category: 'feat',
        items: [
          { scope: 'plans', text: 'migrar ficha salva v1 para PPL + Upper/Lower 5x e exibir dias de descanso', hash: '6f21c1b' }
        ]
      }
    ]
  },
  {
    version: 'v1.2.0',
    date: '2026-12-30',
    previousVersion: 'v1.1.2',
    summary: 'Nova ficha padrão PPL + Upper/Lower 5x (Low Volume) e novos exercícios no catálogo.',
    sections: [
      {
        category: 'feat',
        items: [
          { scope: 'plans', text: 'atualizar ficha padrão para PPL + Upper/Lower 5x (Low Volume)', hash: '04f71a9' },
          { scope: 'catalog', text: 'adicionar remada pronada alta e rosca martelo na polia ao catálogo', hash: '0a8e6d1' }
        ]
      }
    ]
  },
  {
    version: 'v1.1.2',
    date: '2026-12-30',
    previousVersion: 'v1.1.1',
    summary: 'Compilação e assinatura direta do APK via Gradle, zipalign e apksigner.',
    sections: [
      {
        category: 'fix',
        items: [
          { scope: 'ci', text: 'compilar e assinar APK direto com Gradle, zipalign e apksigner', hash: '2ef2687' }
        ]
      }
    ]
  },
  {
    version: 'v1.1.1',
    date: '2026-12-30',
    previousVersion: 'v1.1.0',
    summary: 'Correção do build não-interativo do APK no CI.',
    sections: [
      {
        category: 'fix',
        items: [
          { scope: 'ci', text: 'corrigir build não-interativo do APK Bubblewrap e remover pacote npm', hash: 'bcb1db9' }
        ]
      }
    ]
  },
  {
    version: 'v1.1.0',
    date: '2026-12-30',
    previousVersion: null,
    summary: 'Base do Sísifo Treino: catálogo visual, backup avançado, identidade monocromática e CI/CD.',
    sections: [
      {
        category: 'feat',
        items: [
          { scope: 'ci', text: 'automatizar releases, changelog, GitHub Packages e build de APK', hash: '138f888' },
          { scope: '', text: 'adicionar empacotamento Android APK (TWA), ícones PNG e CI de build', hash: '362bce7' },
          { scope: '', text: 'implementar backup avançado, cofre de auto-snapshots e atualização 1-clique', hash: 'fad798d' },
          { scope: '', text: 'adicionar catálogo de exercícios com guia visual SVG e mapa muscular', hash: '519f966' },
          { scope: '', text: 'renomear app, PWA, storage e bundle offline para sisifo-treino', hash: 'd553429' },
          { scope: '', text: 'adicionar auto-atualização PWA, versionamento e download de cópia offline', hash: '5fdb491' },
          { scope: '', text: 'implementar PWA de treinos offline em arquivo único HTML', hash: '92465c6' }
        ]
      },
      {
        category: 'improve',
        items: [
          { scope: '', text: 'atualizar ícone de Sísifo empurrando a pedra e paleta monocromática em cinza', hash: '211a8b9' },
          { scope: '', text: 'aplicar identidade visual e tema Sísifo Treino (basalto e bronze)', hash: 'e3e0d78' },
          { scope: '', text: 'componentizar UI com Web Components nativos e views desacopladas', hash: '42c317d' },
          { scope: '', text: 'criar camadas core (store/storage), utils puros e services', hash: '2d9695f' },
          { scope: '', text: 'extrair estilos modulares, assets e configuração PWA (manifest + sw)', hash: '18598f4' }
        ]
      },
      {
        category: 'maintenance',
        items: [
          { scope: '', text: 'atualizando frase da home', hash: '0556dd9' },
          { scope: '', text: 'remover vercel.json e tornar validação opcional em scripts/check.mjs', hash: '66e45fb' },
          { scope: '', text: 'atualizar URL sisifo-treino.vercel.app, testes E2E e CI', hash: '3ab1e7e' },
          { scope: '', text: 'remover workflow redundante da Vercel e usar integração nativa via vercel.json', hash: '9145b1d' },
          { scope: '', text: 'atualizando texto do index.html', hash: 'b2589a6' },
          { scope: '', text: 'consolidar PRD em docs/PRD.md e atualizar referência em AGENTS.md', hash: 'd4e36a9' },
          { scope: '', text: 'adicionar build Vercel, extrator offline HTML, E2E e pipelines GitHub Actions', hash: 'dffe3ac' },
          { scope: '', text: 'criar documentação arquitetural e de contexto para IA', hash: 'e897b65' },
          { scope: '', text: 'adicionar testes unitários nativos e atualizar documentação da arquitetura', hash: '3f2b0d8' },
          { scope: '', text: 'adicionar README com funcionalidades e guia de instalação mobile', hash: 'c95f252' },
          { scope: '', text: 'adicionar PRD inicial do aplicativo de treinos', hash: '1914174' }
        ]
      }
    ]
  }
]);
