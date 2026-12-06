Crie um aplicativo web mobile-first (PWA) de uso pessoal para registrar meus treinos de academia. Entregue tudo em um único arquivo HTML (HTML, CSS e JavaScript puro, sem frameworks nem build), em português do Brasil, com interface escura, moderna e pensada para uso com uma mão no celular (botões grandes, mínimo de 44px, navegação por barra inferior).

## Objetivo
Anotar rapidamente as cargas e repetições de cada série durante o treino, ver o que fiz na última vez e acompanhar minha evolução.

## Funcionalidades

1. **Treinos (dias da semana)**
   - Criar, editar, duplicar e excluir treinos (ex.: "Upper A", "Lower A").
   - Associar cada treino a um ou mais dias da semana.
   - A tela inicial mostra o treino do dia em destaque, com botão "Iniciar treino", e permite escolher outro treino manualmente.
   - Deve ser possível salvar configurações de treinos (as fichas)

2. **Exercícios**
   - Dentro de cada treino: adicionar, editar, remover e reordenar exercícios (arrastar ou botões subir/descer).
   - Campos do exercício: nome, número de séries, faixa de repetições (ex.: 6-8), tempo de descanso em segundos, observações.
   - Biblioteca de exercícios reutilizável: ao adicionar, sugerir nomes já cadastrados (autocompletar).
   - Suporte a exercícios de cardio/tempo (ex.: 25 min, prancha 45 s), com campo de duração em vez de carga e repetições.

3. **Modo treino (tela principal de uso)**
   - Lista os exercícios do dia; ao abrir um, mostra as séries.
   - Para cada série: campos de carga (kg) e repetições, com botões +/- (passo de 1 kg e 2,5 kg configurável) e checkbox "concluída".
   - Pré-preencher com os valores da última vez que fiz aquele exercício e exibir "Última vez: 40 kg x 8, 40 kg x 7...".
   - Indicar quando bati recorde de carga ou de repetições (ex.: ícone de troféu).
   - Cronômetro de descanso que inicia ao concluir uma série, com vibração e/ou som ao terminar.
   - Botão para adicionar ou remover série na hora e campo de observação por exercício.
   - Botão "Finalizar treino" que salva a sessão com data, duração e volume total (soma de carga x repetições).

4. **Histórico e evolução**
   - Lista de sessões passadas, com detalhes de cada uma e opção de editar ou excluir.
   - Tela de progresso por exercício: gráfico de linha (desenhado em SVG ou canvas, sem bibliotecas externas) com maior carga e volume ao longo do tempo.
   - Resumo semanal: treinos feitos x planejados e volume total.

5. **Configurações**
   - Unidade (kg/lb), passo de incremento, descanso padrão, ativar/desativar som e vibração.
   - **Exportar e importar backup em JSON** (essencial, porque os dados ficam só no aparelho).
   - Botão para apagar todos os dados, com confirmação.

## Dados iniciais (pré-carregar na primeira abertura)
Já deixe cadastrado este plano Upper/Lower, editável:

- **Segunda – Upper A (força):** Supino reto 4x6-8; Remada curvada 4x6-10; Desenvolvimento com halteres 3x8-10; Puxada frontal 3x8-10; Tríceps testa 3x8-12; Rosca direta 3x8-12.
- **Terça – Lower A (quadríceps):** Agachamento livre 4x6-10; Leg press 3x10-12; Cadeira extensora 3x12-15; Passada 3x10 por perna; Panturrilha em pé 4x12-15.
- **Quarta – Cardio + abdômen:** Cardio moderado 25-35 min; Abdominal na polia 3x10-15; Elevação de pernas 3x12-15; Prancha 3x30-60 s; Abdominal infra 3x15-20.
- **Quinta – Upper B (hipertrofia):** Supino inclinado com halteres 4x8-12; Remada unilateral 4x8-12; Elevação lateral 4x12-15; Crucifixo ou crossover 3x12-15; Face pull 3x12-15; Tríceps corda 3x10-15; Rosca martelo 3x10-12; Rosca de punho 3x12-15.
- **Sexta – Lower B (posterior e glúteo):** Stiff 4x6-10; Elevação pélvica 3x8-12; Mesa flexora 3x10-12; Agachamento búlgaro 3x10 por perna; Panturrilha sentado 4x12-15.
- **Sábado – Cardio leve + abdômen:** Cardio leve 20-30 min; Prancha lateral 3x12-15 por lado; Roda abdominal 3x10-15; Prancha 2x45-60 s.
- **Domingo:** descanso.

## Requisitos técnicos
- Persistência local com IndexedDB (ou localStorage envolto em try/catch) e funcionamento 100% offline.
- PWA: inclua manifest e service worker embutidos (via Blob/data URI, para continuar em arquivo único) e meta tags para instalar na tela inicial no iOS e no Android.
- Evite perder dados: salve a cada série concluída, não só ao finalizar.
- Sem dependências externas e sem requisições de rede (nem fontes ou CDNs).
- Código organizado em seções comentadas (dados, estado, telas, utilidades), para eu poder evoluir depois.
- Estados vazios amigáveis, confirmação antes de excluir qualquer coisa e feedback visual ao salvar.
- Acessibilidade básica: contraste alto, rótulos nos botões e tamanhos de fonte legíveis.

## Entrega
Gere o arquivo completo, funcionando, e ao final explique em poucas linhas como abrir no celular e instalar na tela inicial.