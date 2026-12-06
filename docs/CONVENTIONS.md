# Convenções de Programação Vanilla Web

Estas diretrizes garantem manutenção simples, previsibilidade e alta qualidade sem uso de frameworks.

## 1. Módulos e Encapsulamento
- Utilize **ES Modules nativos** (`import` / `export`) com caminhos relativos explícitos incluindo a extensão `.js`.
- Evite poluir o escopo global (`window`). Compartilhe estado via `store` (`src/core/store.js`) e serviços dedicados (`src/services/`).
- Mantenha funções de cálculo em `src/utils/` puras (sem ler `store` diretamente; receba dados por parâmetro para facilitar testes unitários).

## 2. Web Components (Custom Elements)
- Use Custom Elements (`<app-nome>`) em **Light DOM** para compartilhar os design tokens (`styles/tokens.css`) e estilos sem duplicação.
- Sempre limpe assinaturas no `disconnectedCallback()` para evitar vazamento de memória.
- Prefira passar objetos complexos por propriedades JS (`el.data = ...` / `el.config = ...`) em vez de serializar JSON grande em atributos HTML.

## 3. Ciclo de Vida de Views
- Toda view em `src/views/` deve exportar `mount<Nome>View(container)` e retornar uma função `cleanup()`.
- `cleanup()` **deve** remover todos os `addEventListener` adicionados ao `container` e limpar qualquer `setInterval`/`setTimeout` criado pela view.
- Use **delegação de eventos** (`data-action` / `data-<view>-action`) em vez de anexar um listener por botão em listas dinâmicas.

## 4. Segurança e Acessibilidade
- Sempre sanitize dados dinâmicos com `esc()` ao montar strings HTML.
- Todos os elementos clicáveis devem ter área mínima de `44px × 44px` e `aria-label` quando exibirem apenas ícones.
- Inputs devem manter `font-size: 16px` para evitar zoom involuntário no iOS Safari e utilizar `inputmode="decimal"` ou `inputmode="numeric"`.
- Modais devem ser fecháveis por botão explícito, clique fora e tecla `Escape`.

## 5. Testes e Commits
- Novas regras em `src/utils/` ou `src/services/` devem vir acompanhadas de testes em `tests/` usando `node:test` e `node:assert/strict`.
- Utilize mensagens de commit no padrão Conventional Commits (`feat:`, `fix:`, `refactor:`, `docs:`, `test:`, `ci:`).
