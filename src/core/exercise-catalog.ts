import type { CatalogExercise, ExerciseType, DurationUnit } from '@/types/models';

/**
 * Catálogo curado de exercícios em PT-BR (inspirado na taxonomia do Hevy).
 * Mantido como módulo estático read-only para não inflar localStorage/IndexedDB/backups.
 * Todos os exercícios das fichas padrão (default-data.js) possuem match exato por nome/id.
 */

export const MUSCLE_GROUPS: Readonly<Record<string, { readonly id: string; readonly label: string; readonly superGroup: string }>> = Object.freeze({
  chest: { id: 'chest', label: 'Peitoral', superGroup: 'chest' },
  lats: { id: 'lats', label: 'Dorsal', superGroup: 'back' },
  upper_back: { id: 'upper_back', label: 'Costas superiores', superGroup: 'back' },
  traps: { id: 'traps', label: 'Trapézio', superGroup: 'back' },
  lower_back: { id: 'lower_back', label: 'Lombar', superGroup: 'back' },
  shoulders: { id: 'shoulders', label: 'Ombros', superGroup: 'shoulders' },
  biceps: { id: 'biceps', label: 'Bíceps', superGroup: 'arms' },
  triceps: { id: 'triceps', label: 'Tríceps', superGroup: 'arms' },
  forearms: { id: 'forearms', label: 'Antebraços', superGroup: 'arms' },
  quadriceps: { id: 'quadriceps', label: 'Quadríceps', superGroup: 'legs' },
  hamstrings: { id: 'hamstrings', label: 'Posteriores de coxa', superGroup: 'legs' },
  glutes: { id: 'glutes', label: 'Glúteos', superGroup: 'legs' },
  calves: { id: 'calves', label: 'Panturrilhas', superGroup: 'legs' },
  adductors: { id: 'adductors', label: 'Adutores', superGroup: 'legs' },
  abductors: { id: 'abductors', label: 'Abdutores', superGroup: 'legs' },
  abdominals: { id: 'abdominals', label: 'Abdômen / Core', superGroup: 'core' },
  cardio: { id: 'cardio', label: 'Cardio', superGroup: 'cardio' },
  full_body: { id: 'full_body', label: 'Corpo inteiro', superGroup: 'other' }
});

export const MUSCLE_FILTER_CHIPS: readonly { readonly id: string; readonly label: string; readonly muscles: readonly string[] | null }[] = Object.freeze([
  { id: 'all', label: 'Todos', muscles: null },
  { id: 'chest', label: 'Peitoral', muscles: ['chest'] },
  { id: 'back', label: 'Costas', muscles: ['lats', 'upper_back', 'traps', 'lower_back'] },
  { id: 'shoulders', label: 'Ombros', muscles: ['shoulders'] },
  { id: 'biceps', label: 'Bíceps', muscles: ['biceps'] },
  { id: 'triceps', label: 'Tríceps', muscles: ['triceps'] },
  { id: 'forearms', label: 'Antebraços', muscles: ['forearms'] },
  { id: 'quadriceps', label: 'Quadríceps', muscles: ['quadriceps'] },
  { id: 'hamstrings', label: 'Posteriores', muscles: ['hamstrings'] },
  { id: 'glutes', label: 'Glúteos', muscles: ['glutes'] },
  { id: 'calves', label: 'Panturrilhas', muscles: ['calves'] },
  { id: 'adductors_abductors', label: 'Adut./Abdut.', muscles: ['adductors', 'abductors'] },
  { id: 'abdominals', label: 'Abdômen', muscles: ['abdominals'] },
  { id: 'cardio', label: 'Cardio', muscles: ['cardio'] },
  { id: 'full_body', label: 'Corpo inteiro', muscles: ['full_body'] }
]);

export const EQUIPMENT_TYPES: Readonly<Record<string, { readonly id: string; readonly label: string }>> = Object.freeze({
  barbell: { id: 'barbell', label: 'Barra' },
  dumbbell: { id: 'dumbbell', label: 'Halteres' },
  machine: { id: 'machine', label: 'Máquina' },
  cable: { id: 'cable', label: 'Cabo / Polia' },
  none: { id: 'none', label: 'Peso corporal' },
  kettlebell: { id: 'kettlebell', label: 'Kettlebell' },
  plate: { id: 'plate', label: 'Anilha' },
  resistance_band: { id: 'resistance_band', label: 'Elástico' },
  suspension: { id: 'suspension', label: 'Fita (TRX)' },
  other: { id: 'other', label: 'Outro' }
});

export const EXERCISE_CATALOG: readonly CatalogExercise[] = Object.freeze([
  // ==================== PEITORAL (9) ====================
  {
    id: 'cat_supino_reto',
    name: 'Supino reto',
    aliases: ['supino barra', 'bench press', 'supino reto com barra'],
    primaryMuscle: 'chest',
    secondaryMuscles: ['triceps', 'shoulders'],
    equipment: 'barbell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 120,
    movementId: 'press_horizontal',
    instructions: [
      'Deite no banco plano com os pés firmes no chão e as escápulas retraídas e encaixadas.',
      'Segure a barra um pouco além da largura dos ombros e retire-a do suporte sobre a linha do peito.',
      'Desça a barra de forma controlada até tocar levemente a linha média do peitoral.',
      'Empurre de volta até a extensão quase total dos cotovelos mantendo os ombros estáveis.'
    ],
    cues: ['Escápulas retraídas', 'Cotovelos a ~45° do tronco', 'Punhos alinhados com o antebraço']
  },
  {
    id: 'cat_supino_reto_halteres',
    name: 'Supino reto com halteres',
    aliases: ['dumbbell bench press', 'supino halter'],
    primaryMuscle: 'chest',
    secondaryMuscles: ['triceps', 'shoulders'],
    equipment: 'dumbbell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 120,
    movementId: 'press_horizontal',
    instructions: [
      'Apoie os halteres nas coxas e deite no banco plano trazendo os pesos para a lateral do peito.',
      'Mantenha os pés firmes no chão e o peito aberto com leve arco lombar natural.',
      'Empurre os halteres para cima convergindo levemente no topo sem bater um no outro.',
      'Desça controladamente até alongar o peitoral mantendo os cotovelos abaixo da linha dos ombros.'
    ],
    cues: ['Amplitude completa sem perder tensão', 'Cotovelos levemente fechados', 'Descida controlada']
  },
  {
    id: 'cat_supino_inclinado_halteres',
    name: 'Supino inclinado com halteres',
    aliases: ['incline dumbbell press', 'supino 30 graus', 'supino 45'],
    primaryMuscle: 'chest',
    secondaryMuscles: ['shoulders', 'triceps'],
    equipment: 'dumbbell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 90,
    movementId: 'press_incline',
    instructions: [
      'Ajuste o banco entre 30° e 45° de inclinação e apoie firmemente as costas e os pés.',
      'Posicione os halteres na altura da parte superior do peitoral com palmas voltadas para frente.',
      'Empurre para cima até estender quase completamente os braços.',
      'Retorne devagar mantendo o controle na fase excêntrica.'
    ],
    cues: ['Banco ideal em 30°', 'Ombros para trás e para baixo', 'Evite hiperestender a lombar']
  },
  {
    id: 'cat_supino_inclinado_barra',
    name: 'Supino inclinado com barra',
    aliases: ['incline barbell bench press', 'supino superior barra'],
    primaryMuscle: 'chest',
    secondaryMuscles: ['shoulders', 'triceps'],
    equipment: 'barbell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 120,
    movementId: 'press_incline',
    instructions: [
      'Deite no banco inclinado com os olhos alinhados sob a barra e os pés firmes no chão.',
      'Retire a barra do suporte e estabilize sobre a porção superior do peitoral.',
      'Desça controladamente em direção à clavícula/peito superior.',
      'Empurre com firmeza de volta à posição inicial.'
    ],
    cues: ['Trajetória levemente diagonal', 'Escápulas firmes no encosto', 'Sem quicar no peito']
  },
  {
    id: 'cat_supino_maquina',
    name: 'Supino máquina (Chest press)',
    aliases: ['chest press', 'supino articulado', 'supino sentado'],
    primaryMuscle: 'chest',
    secondaryMuscles: ['triceps', 'shoulders'],
    equipment: 'machine',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 90,
    movementId: 'press_horizontal',
    instructions: [
      'Ajuste a altura do banco para que as manoplas fiquem alinhadas à linha média do peitoral.',
      'Apoie costas e cabeça no encosto, mantendo o peito estufado.',
      'Empurre as alavancas à frente até quase estender os cotovelos.',
      'Retorne devagar sem deixar as placas baterem no final da descida.'
    ],
    cues: ['Manoplas na linha do peito', 'Ombros colados no encosto', 'Tensão contínua']
  },
  {
    id: 'cat_crucifixo_crossover',
    name: 'Crucifixo ou crossover',
    aliases: ['crossover', 'cable fly', 'crucifixo halteres', 'crucifixo polia'],
    primaryMuscle: 'chest',
    secondaryMuscles: ['shoulders'],
    equipment: 'cable',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'fly',
    instructions: [
      'Segure as alças com um passo à frente para estabilizar o tronco e leve flexão nos cotovelos.',
      'Abra os braços em arco até sentir bom alongamento no peitoral.',
      'Feche os braços à frente do corpo como se abraçasse um tronco, contraindo o peito por 1 segundo.',
      'Retorne lentamente mantendo o ângulo dos cotovelos constante.'
    ],
    cues: ['Ângulo fixo no cotovelo', 'Pense em aproximar os bíceps', 'Pico de contração no centro']
  },
  {
    id: 'cat_peck_deck',
    name: 'Peck deck (Voador)',
    aliases: ['voador', 'pec deck', 'machine fly', 'crucifixo maquina'],
    primaryMuscle: 'chest',
    secondaryMuscles: ['shoulders'],
    equipment: 'machine',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'fly',
    instructions: [
      'Ajuste o assento para que os braços fiquem paralelos ao chão na linha do peitoral.',
      'Apoie firmemente as costas no encosto e segure as manoplas com leve flexão de cotovelo.',
      'Aproxime os braços à frente espremendo o peitoral no ponto final.',
      'Retorne com controle até o limite confortável de alongamento.'
    ],
    cues: ['Peito aberto o tempo todo', 'Não encolha os ombros', 'Controle na abertura']
  },
  {
    id: 'cat_flexao_bracos',
    name: 'Flexão de braços',
    aliases: ['push up', 'push-up', 'apoio no solo'],
    primaryMuscle: 'chest',
    secondaryMuscles: ['triceps', 'shoulders', 'abdominals'],
    equipment: 'none',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'press_horizontal',
    instructions: [
      'Posicione as mãos um pouco mais largas que os ombros e mantenha o corpo alinhado da cabeça aos calcanhares.',
      'Contraia abdômen e glúteos para evitar que o quadril caia.',
      'Desça o peito em direção ao chão com cotovelos em diagonal (~45°).',
      'Empurre o solo de volta até estender os braços.'
    ],
    cues: ['Corpo em prancha rígida', 'Cotovelos em seta, não abertos a 90°', 'Amplitude completa']
  },
  {
    id: 'cat_paralelas_peito',
    name: 'Paralelas (Foco peitoral)',
    aliases: ['chest dip', 'mergulho paralelas', 'dips'],
    primaryMuscle: 'chest',
    secondaryMuscles: ['triceps', 'shoulders'],
    equipment: 'none',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 90,
    movementId: 'dip',
    instructions: [
      'Apoie-se nas barras paralelas com braços estendidos e incline levemente o tronco para frente.',
      'Flexione os joelhos cruzando os tornozelos atrás para estabilidade.',
      'Desça controladamente até os ombros ficarem próximos à linha dos cotovelos.',
      'Empurre de volta mantendo a inclinação do tronco.'
    ],
    cues: ['Tronco inclinado ~20–30°', 'Ombros longe das orelhas', 'Controle no ponto mais baixo']
  },

  // ==================== COSTAS (14) ====================
  {
    id: 'cat_puxada_frontal',
    name: 'Puxada frontal',
    aliases: ['lat pulldown', 'puxador frente', 'puxada alta aberta', 'pulley frente'],
    primaryMuscle: 'lats',
    secondaryMuscles: ['biceps', 'upper_back', 'forearms'],
    equipment: 'cable',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 90,
    movementId: 'pulldown',
    instructions: [
      'Trave as coxas sob o apoio e segure a barra com pegada pronada um pouco além da largura dos ombros.',
      'Incline levemente o tronco para trás (~10–15°) com o peito aberto.',
      'Puxe a barra em direção à parte superior do peito conduzindo os cotovelos para baixo.',
      'Retorne de forma controlada até alongar completamente os dorsais no topo.'
    ],
    cues: ['Puxe pelos cotovelos', 'Deprima as escápulas antes de flexionar o braço', 'Sem balançar o tronco']
  },
  {
    id: 'cat_puxada_neutra',
    name: 'Puxada neutra (Triângulo)',
    aliases: ['close grip pulldown', 'puxada triangulo', 'puxada pegada fechada'],
    primaryMuscle: 'lats',
    secondaryMuscles: ['biceps', 'upper_back'],
    equipment: 'cable',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 90,
    movementId: 'pulldown',
    instructions: [
      'Conecte o triângulo na polia alta e fixe as coxas sob a almofada.',
      'Segure com palmas voltadas uma para a outra e estufe o peito.',
      'Puxe o triângulo em direção ao centro do peito mantendo os cotovelos próximos ao corpo.',
      'Suba controladamente permitindo o alongamento completo das escápulas.'
    ],
    cues: ['Cotovelos rentes ao tronco', 'Peito alto no final da puxada', 'Alongue bem no topo']
  },
  {
    id: 'cat_barra_fixa',
    name: 'Barra fixa (Pronada)',
    aliases: ['pull up', 'pull-up', 'barra fixa aberta'],
    primaryMuscle: 'lats',
    secondaryMuscles: ['biceps', 'upper_back', 'forearms'],
    equipment: 'none',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 120,
    movementId: 'pulldown',
    instructions: [
      'Segure a barra com pegada pronada pouco além da largura dos ombros e braços estendidos.',
      'Ative o core e puxe o peito em direção à barra conduzindo os cotovelos para baixo e para trás.',
      'Passe o queixo acima da barra mantendo o controle do corpo.',
      'Desça devagar até estender completamente os braços.'
    ],
    cues: ['Evite impulso com as pernas', 'Peito em direção à barra', 'Descida controlada']
  },
  {
    id: 'cat_barra_fixa_assistida',
    name: 'Barra fixa assistida (Graviton)',
    aliases: ['assisted pull up', 'graviton', 'barra guiada'],
    primaryMuscle: 'lats',
    secondaryMuscles: ['biceps', 'upper_back'],
    equipment: 'machine',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 90,
    movementId: 'pulldown',
    instructions: [
      'Selecione o contrapeso adequado (quanto menor a carga no graviton, mais difícil o exercício).',
      'Apoie os joelhos ou pés na plataforma e segure a barra superior.',
      'Puxe o corpo para cima aproximando o peito da barra com escápulas encaixadas.',
      'Desça devagar até estender completamente os braços.'
    ],
    cues: ['Movimento vertical limpo', 'Sem deixar a plataforma quicar', 'Progrida reduzindo o auxílio']
  },
  {
    id: 'cat_pulldown_bracos_estendidos',
    name: 'Pulldown com braços estendidos',
    aliases: ['straight arm pulldown', 'pulldown corda', 'pullover polia'],
    primaryMuscle: 'lats',
    secondaryMuscles: ['triceps', 'abdominals'],
    equipment: 'cable',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'pulldown',
    instructions: [
      'Fique em pé de frente para a polia alta, incline levemente o quadril para trás e segure a barra ou corda.',
      'Mantenha os braços quase estendidos com leve flexão fixa nos cotovelos.',
      'Puxe a barra em arco até encostar nas coxas contraindo forte o dorsal.',
      'Retorne devagar até a altura dos ombros/cabeça sem perder postura.'
    ],
    cues: ['Braços quase retos', 'Sinta o dorsal puxando o úmero para baixo', 'Core firme']
  },
  {
    id: 'cat_remada_curvada',
    name: 'Remada curvada',
    aliases: ['barbell row', 'bent over row', 'remada barra'],
    primaryMuscle: 'upper_back',
    secondaryMuscles: ['lats', 'biceps', 'lower_back', 'forearms'],
    equipment: 'barbell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 120,
    movementId: 'row_horizontal',
    instructions: [
      'Segure a barra na largura dos ombros, destrave os joelhos e incline o tronco entre 30° e 45° com coluna neutra.',
      'Puxe a barra em direção ao umbigo/parte inferior do abdômen espremendo as escápulas.',
      'Segure brevemente no topo sem usar impulso exagerado da lombar.',
      'Desça a barra controladamente até estender os braços.'
    ],
    cues: ['Coluna neutra o tempo todo', 'Puxe para o umbigo, não para o pescoço', 'Core travado']
  },
  {
    id: 'cat_remada_unilateral',
    name: 'Remada unilateral',
    aliases: ['serrote', 'one arm dumbbell row', 'remada halter', 'remada serrote'],
    primaryMuscle: 'lats',
    secondaryMuscles: ['upper_back', 'biceps', 'forearms'],
    equipment: 'dumbbell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 90,
    movementId: 'row_horizontal',
    instructions: [
      'Apoie uma mão e o joelho do mesmo lado no banco (ou apoie a mão no banco com pés no chão) mantendo a coluna reta.',
      'Segure o halter com o braço livre estendido abaixo do ombro.',
      'Puxe o halter em direção ao quadril conduzindo o cotovelo junto ao tronco.',
      'Retorne controladamente alongando o dorsal sem girar excessivamente o tronco.'
    ],
    cues: ['Trajetória em arco para o quadril', 'Sem rodar o tronco', 'Mesma cadência nos dois lados']
  },
  {
    id: 'cat_remada_baixa',
    name: 'Remada baixa na polia',
    aliases: ['seated cable row', 'remada sentada', 'remada triangulo'],
    primaryMuscle: 'upper_back',
    secondaryMuscles: ['lats', 'biceps'],
    equipment: 'cable',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 90,
    movementId: 'row_horizontal',
    instructions: [
      'Sente-se com os pés apoiados, joelhos levemente flexionados e coluna ereta.',
      'Segure o triângulo ou barra neutra com os braços estendidos à frente.',
      'Puxe em direção ao abdômen retraindo bem as escápulas e mantendo o peito aberto.',
      'Estenda os braços de volta de forma controlada sem arredondar a lombar.'
    ],
    cues: ['Tronco estável', 'Retração escapular no final', 'Ombros relaxados para baixo']
  },
  {
    id: 'cat_remada_articulada',
    name: 'Remada articulada (Máquina)',
    aliases: ['machine row', 'chest supported row', 'remada maquina'],
    primaryMuscle: 'upper_back',
    secondaryMuscles: ['lats', 'biceps'],
    equipment: 'machine',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 90,
    movementId: 'row_horizontal',
    instructions: [
      'Ajuste o banco e o apoio peitoral para alcançar as manoplas com braços estendidos.',
      'Mantenha o peito encostado na almofada durante toda a série.',
      'Puxe as manoplas para trás apertando o meio das costas.',
      'Retorne devagar controlando o alongamento das escápulas.'
    ],
    cues: ['Peito sempre colado ao apoio', 'Zero compensação lombar', 'Pausa curta na contração']
  },
  {
    id: 'cat_remada_cavalinho',
    name: 'Remada cavalinho (Barra T)',
    aliases: ['t-bar row', 'remada barra t', 'landmine row'],
    primaryMuscle: 'upper_back',
    secondaryMuscles: ['lats', 'biceps', 'lower_back'],
    equipment: 'barbell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 120,
    movementId: 'row_horizontal',
    instructions: [
      'Posicione-se sobre a barra T com pés afastados, joelhos semiflexionados e tronco inclinado.',
      'Segure o pegador mantendo a coluna neutra e o abdômen contraído.',
      'Puxe a carga em direção ao peito/abdômen aproximando as escápulas.',
      'Desça controladamente até alongar os braços.'
    ],
    cues: ['Mantenha a inclinação fixa', 'Peito aberto', 'Controle na descida']
  },
  {
    id: 'cat_remada_pronada_alta',
    name: 'Remada pronada alta',
    aliases: ['high row', 'remada alta pronada', 'upper back row', 'remada aberta maquina'],
    primaryMuscle: 'upper_back',
    secondaryMuscles: ['traps', 'shoulders', 'biceps'],
    equipment: 'machine',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 150,
    movementId: 'row_horizontal',
    instructions: [
      'Ajuste a máquina, cavalinho ou polia para puxar com pegada pronada (palmas para baixo) e cotovelos ligeiramente abertos (~45°–60°).',
      'Mantenha o peito estável no apoio (ou tronco firme) e as escápulas livres para alongar à frente.',
      'Puxe conduzindo os cotovelos para trás e para fora, contraindo trapézio médio, romboides e parte superior das costas.',
      'Retorne de forma controlada até estender bem os braços e alongar as escápulas.'
    ],
    cues: ['Cotovelos abertos na linha superior das costas', 'Retração escapular controlada', 'Evite encolher os ombros para as orelhas']
  },
  {
    id: 'cat_encolhimento_halteres',
    name: 'Encolhimento de ombros com halteres',
    aliases: ['dumbbell shrug', 'shrug', 'trapezio halter'],
    primaryMuscle: 'traps',
    secondaryMuscles: ['forearms'],
    equipment: 'dumbbell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'shrug',
    instructions: [
      'Fique em pé segurando um halter em cada mão ao lado do corpo, com braços estendidos.',
      'Eleve os ombros verticalmente em direção às orelhas sem flexionar os cotovelos.',
      'Segure a contração no topo por 1 segundo.',
      'Desça os ombros lentamente até alongar totalmente o trapézio.'
    ],
    cues: ['Movimento reto para cima', 'Não gire os ombros', 'Pausa de 1s no topo']
  },
  {
    id: 'cat_levantamento_terra',
    name: 'Levantamento terra convencional',
    aliases: ['deadlift', 'terra', 'levantamento terra'],
    primaryMuscle: 'lower_back',
    secondaryMuscles: ['glutes', 'hamstrings', 'quadriceps', 'traps', 'forearms'],
    equipment: 'barbell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 180,
    movementId: 'hip_hinge',
    instructions: [
      'Aproxime as canelas da barra com pés na largura do quadril e segure a barra logo fora das pernas.',
      'Estufe o peito, trave os dorsais ("esmagando as axilas") e crie pressão abdominal.',
      'Empurre o chão com as pernas mantendo a barra rente às canelas e coxas até estender quadril e joelhos.',
      'Desça levando o quadril para trás primeiro e flexionando os joelhos quando a barra passar deles.'
    ],
    cues: ['Barra sempre colada no corpo', 'Coluna neutra sem arredondar', 'Tire a folga da barra antes de subir']
  },
  {
    id: 'cat_extensao_lombar',
    name: 'Extensão lombar (Banco romano)',
    aliases: ['back extension', 'hyperextension', 'hiperextensao lombar'],
    primaryMuscle: 'lower_back',
    secondaryMuscles: ['glutes', 'hamstrings'],
    equipment: 'none',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'hip_hinge',
    instructions: [
      'Ajuste o apoio do banco romano logo abaixo da crista do quadril e fixe os tornozelos.',
      'Desça o tronco dobrando a partir do quadril com a coluna neutra.',
      'Suba contraindo glúteos, posteriores e eretores até alinhar o tronco com as pernas.',
      'Evite hiperestender a lombar além da linha reta do corpo.'
    ],
    cues: ['Suba até alinhar o tronco', 'Contraia os glúteos no topo', 'Movimento sem trancos']
  },

  // ==================== OMBROS (7) ====================
  {
    id: 'cat_desenvolvimento_halteres',
    name: 'Desenvolvimento com halteres',
    aliases: ['dumbbell shoulder press', 'overhead press halteres', 'ombro halteres'],
    primaryMuscle: 'shoulders',
    secondaryMuscles: ['triceps', 'upper_back'],
    equipment: 'dumbbell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 90,
    movementId: 'press_vertical',
    instructions: [
      'Sente-se no banco com encosto vertical (ou ligeiramente inclinado) e pés bem apoiados.',
      'Eleve os halteres à altura das orelhas com os cotovelos levemente à frente do plano do tronco.',
      'Empurre os halteres para cima até quase estender os cotovelos.',
      'Desça controladamente até a altura das orelhas ou queixo.'
    ],
    cues: ['Cotovelos no plano escapular (~30° à frente)', 'Core firme contra o encosto', 'Sem bater os halteres no topo']
  },
  {
    id: 'cat_desenvolvimento_militar',
    name: 'Desenvolvimento militar com barra',
    aliases: ['overhead press', 'ohp', 'militar barra', 'shoulder press barbell'],
    primaryMuscle: 'shoulders',
    secondaryMuscles: ['triceps', 'abdominals'],
    equipment: 'barbell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 120,
    movementId: 'press_vertical',
    instructions: [
      'Em pé com pés na largura dos ombros, apoie a barra na parte frontal dos ombros com pegada um pouco além deles.',
      'Contraia glúteos e abdômen para travar a coluna.',
      'Empurre a barra verticalmente passando perto do rosto e encaixe a cabeça à frente no topo.',
      'Retorne a barra com controle até a posição inicial.'
    ],
    cues: ['Glúteos e abdômen contraídos', 'Barra sobe em linha reta', 'Antebraços verticais']
  },
  {
    id: 'cat_desenvolvimento_maquina',
    name: 'Desenvolvimento na máquina',
    aliases: ['machine shoulder press', 'desenvolvimento articulado'],
    primaryMuscle: 'shoulders',
    secondaryMuscles: ['triceps'],
    equipment: 'machine',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 90,
    movementId: 'press_vertical',
    instructions: [
      'Regule o banco para que as manoplas comecem na altura das orelhas/queixo.',
      'Apoie as costas firmemente no encosto e segure as alavancas.',
      'Empurre para cima até quase estender totalmente os cotovelos.',
      'Desça devagar mantendo tensão constante nos deltoides.'
    ],
    cues: ['Não descolar a lombar do encosto', 'Descida controlada', 'Ombros encaixados']
  },
  {
    id: 'cat_elevacao_lateral',
    name: 'Elevação lateral',
    aliases: ['lateral raise', 'elevacao lateral com halteres', 'abducao de ombros'],
    primaryMuscle: 'shoulders',
    secondaryMuscles: ['traps'],
    equipment: 'dumbbell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'lateral_raise',
    instructions: [
      'Fique em pé com um halter em cada mão ao lado das coxas e leve flexão nos cotovelos.',
      'Eleve os braços lateralmente (ligeiramente à frente do corpo) até a altura dos ombros.',
      'Mantenha os punhos neutros e evite encolher o trapézio.',
      'Desça lentamente resistindo à gravidade.'
    ],
    cues: ['Lidere o movimento pelos cotovelos', 'Suba até a linha do ombro', 'Sem balançar o tronco']
  },
  {
    id: 'cat_elevacao_lateral_polia',
    name: 'Elevação lateral na polia',
    aliases: ['cable lateral raise', 'elevacao lateral cabo'],
    primaryMuscle: 'shoulders',
    secondaryMuscles: ['traps'],
    equipment: 'cable',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'lateral_raise',
    instructions: [
      'Posicione a polia na altura do punho/quadril e fique de lado para o aparelho.',
      'Segure a alça com a mão mais distante da polia, mantendo o tronco firme.',
      'Eleve o braço lateralmente em arco até a linha do ombro.',
      'Retorne controladamente mantendo tensão contínua no cabo.'
    ],
    cues: ['Tensão constante desde o início', 'Ombro longe da orelha', 'Controle total na descida']
  },
  {
    id: 'cat_face_pull',
    name: 'Face pull',
    aliases: ['puxada para o rosto', 'facepull', 'posterior de ombro corda'],
    primaryMuscle: 'shoulders',
    secondaryMuscles: ['upper_back', 'traps'],
    equipment: 'cable',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'face_pull',
    instructions: [
      'Ajuste a polia na altura dos olhos ou testa usando a corda.',
      'Segure as extremidades com os polegares apontando para trás e dê um passo à frente para tensionar o cabo.',
      'Puxe a corda em direção à testa abrindo as mãos e realizando rotação externa dos ombros.',
      'Segure 1 segundo no final e retorne lentamente.'
    ],
    cues: ['Mãos terminam ao lado das orelhas', 'Cotovelos altos', 'Foco em deltoide posterior e manguito']
  },
  {
    id: 'cat_crucifixo_inverso',
    name: 'Crucifixo inverso (Máquina ou polia)',
    aliases: ['reverse fly', 'peck deck inverso', 'voador inverso', 'rear delt fly', 'crucifixo inverso', 'crucifixo inverso halteres', 'crucifixo inverso polia'],
    primaryMuscle: 'shoulders',
    secondaryMuscles: ['upper_back'],
    equipment: 'machine',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'fly',
    instructions: [
      'Sente-se de frente para o encosto da máquina (ou posicione a polia na altura dos ombros).',
      'Segure as manoplas ou cabos com braços estendidos à frente e leve flexão nos cotovelos.',
      'Abra os braços para trás levando as mãos em direção à linha dos ombros.',
      'Retorne devagar sem deixar os pesos baterem.'
    ],
    cues: ['Evite encolher o trapézio', 'Empurre as mãos para os lados e para trás', 'Amplitude controlada']
  },

  // ==================== BRAÇOS (14) ====================
  {
    id: 'cat_rosca_direta',
    name: 'Rosca direta',
    aliases: ['barbell curl', 'rosca barra', 'rosca barra w', 'biceps curl'],
    primaryMuscle: 'biceps',
    secondaryMuscles: ['forearms'],
    equipment: 'barbell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'curl',
    instructions: [
      'Fique em pé segurando a barra reta ou W na largura dos ombros com palmas voltadas para frente.',
      'Mantenha os cotovelos próximos às costelas e o tronco estável.',
      'Flexione os cotovelos subindo a barra até contrair completamente o bíceps.',
      'Desça controladamente até quase estender totalmente os braços.'
    ],
    cues: ['Cotovelos fixos ao lado do tronco', 'Sem jogar a lombar para trás', 'Descida em 2–3 segundos']
  },
  {
    id: 'cat_rosca_alternada',
    name: 'Rosca alternada com halteres',
    aliases: ['alternating dumbbell curl', 'rosca alternada', 'biceps halteres'],
    primaryMuscle: 'biceps',
    secondaryMuscles: ['forearms'],
    equipment: 'dumbbell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'curl',
    instructions: [
      'Segure um halter em cada mão ao lado do corpo com palmas voltadas para dentro.',
      'Suba um braço girando a palma para cima (supinação) durante a flexão do cotovelo.',
      'Contraia o bíceps no topo e desça devagar antes de alternar para o outro braço.'
    ],
    cues: ['Gire o punho durante a subida', 'Ombros relaxados', 'Sem balanço lateral']
  },
  {
    id: 'cat_rosca_martelo',
    name: 'Rosca martelo',
    aliases: ['hammer curl', 'rosca neutra', 'martelo halteres'],
    primaryMuscle: 'biceps',
    secondaryMuscles: ['forearms'],
    equipment: 'dumbbell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'curl',
    instructions: [
      'Em pé ou sentado, segure os halteres com pegada neutra (palmas voltadas uma para a outra).',
      'Mantenha os cotovelos junto ao corpo.',
      'Flexione os braços subindo os halteres em direção aos ombros sem girar os punhos.',
      'Retorne lentamente até a extensão completa.'
    ],
    cues: ['Pegada neutra do início ao fim', 'Trabalha braquial e braquiorradial', 'Sem impulso']
  },
  {
    id: 'cat_rosca_martelo_polia',
    name: 'Rosca martelo na polia (Corda)',
    aliases: ['rope hammer curl', 'martelo corda', 'rosca martelo cabo', 'martelo polia'],
    primaryMuscle: 'biceps',
    secondaryMuscles: ['forearms'],
    equipment: 'cable',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 90,
    movementId: 'curl',
    instructions: [
      'Prenda a corda na polia baixa e segure as extremidades com pegada neutra (polegares apontando para cima).',
      'Mantenha o tronco estável e os cotovelos fixos junto às costelas.',
      'Flexione os cotovelos subindo a corda em direção aos ombros sob tensão contínua do cabo.',
      'Desça controladamente até quase estender totalmente os braços sem perder a tensão.'
    ],
    cues: ['Tensão constante do cabo', 'Recruta braquial e braquiorradial', 'Cotovelos fixos ao lado do corpo']
  },
  {
    id: 'cat_rosca_scott',
    name: 'Rosca Scott (Barra W ou máquina)',
    aliases: ['preacher curl', 'banco scott', 'rosca banco scott'],
    primaryMuscle: 'biceps',
    secondaryMuscles: ['forearms'],
    equipment: 'barbell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'curl',
    instructions: [
      'Ajuste o banco Scott de modo que as axilas fiquem confortavelmente encaixadas no topo do apoio.',
      'Apoie totalmente a parte posterior dos braços e segure a barra W ou manoplas.',
      'Flexione os cotovelos elevando a carga até o ponto de maior tensão.',
      'Desça controladamente evitando estender com tranco no fundo.'
    ],
    cues: ['Braços colados no apoio', 'Controle total nos últimos graus de descida', 'Punhos firmes']
  },
  {
    id: 'cat_rosca_inclinada',
    name: 'Rosca inclinada com halteres',
    aliases: ['incline dumbbell curl', 'rosca banco 45'],
    primaryMuscle: 'biceps',
    secondaryMuscles: ['forearms'],
    equipment: 'dumbbell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'curl',
    instructions: [
      'Ajuste o banco a 45°–60°, apoie costas e cabeça e deixe os braços penderem atrás da linha do tronco.',
      'Mantenha os cotovelos apontados para baixo durante o movimento.',
      'Flexione os cotovelos levando os halteres em direção aos ombros.',
      'Desça lentamente aproveitando o alongamento máximo da cabeça longa do bíceps.'
    ],
    cues: ['Cotovelos atrás do tronco', 'Amplitude longa', 'Carga moderada com execução limpa']
  },
  {
    id: 'cat_rosca_polia_baixa',
    name: 'Rosca na polia baixa',
    aliases: ['cable curl', 'rosca cabo', 'rosca pulley'],
    primaryMuscle: 'biceps',
    secondaryMuscles: ['forearms'],
    equipment: 'cable',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'curl',
    instructions: [
      'Conecte a barra reta ou W na polia baixa e segure com pegada supinada.',
      'Mantenha postura firme e cotovelos junto às costelas.',
      'Flexione os cotovelos contraindo o bíceps no topo.',
      'Desça devagar mantendo tensão constante do cabo.'
    ],
    cues: ['Tensão contínua no topo e na base', 'Tronco imóvel', 'Punhos neutros']
  },
  {
    id: 'cat_triceps_testa',
    name: 'Tríceps testa',
    aliases: ['skullcrusher', 'skull crusher', 'extensao de triceps deitado', 'triceps barra w'],
    primaryMuscle: 'triceps',
    secondaryMuscles: ['forearms'],
    equipment: 'barbell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'triceps_ext',
    instructions: [
      'Deite no banco plano segurando a barra W ou halteres acima do peito/testa.',
      'Mantenha os braços ligeiramente inclinados para trás para manter tensão no topo.',
      'Flexione apenas os cotovelos levando a barra em direção à testa ou atrás da cabeça.',
      'Estenda os cotovelos de volta controlando o movimento.'
    ],
    cues: ['Cotovelos apontados para frente, sem abrir demais', 'Movimento exclusivo do cotovelo', 'Desça com controle']
  },
  {
    id: 'cat_triceps_corda',
    name: 'Tríceps corda',
    aliases: ['triceps rope pushdown', 'pulley corda', 'triceps polia corda'],
    primaryMuscle: 'triceps',
    secondaryMuscles: [],
    equipment: 'cable',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'triceps_ext',
    instructions: [
      'Fique de frente para a polia alta segurando a corda com os cotovelos junto às costelas.',
      'Estenda os cotovelos empurrando a corda para baixo e afastando ligeiramente as pontas no final.',
      'Contraia forte o tríceps na extensão total.',
      'Retorne devagar até o antebraço passar de 90° sem mover os ombros.'
    ],
    cues: ['Cotovelos travados ao lado do tronco', 'Abra a corda ao final', 'Sem jogar o peso do corpo']
  },
  {
    id: 'cat_triceps_pulley_barra',
    name: 'Tríceps pulley com barra reta',
    aliases: ['triceps pushdown', 'pulley barra', 'triceps polia barra'],
    primaryMuscle: 'triceps',
    secondaryMuscles: [],
    equipment: 'cable',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'triceps_ext',
    instructions: [
      'Segure a barra reta ou V na polia alta com pegada pronada e cotovelos junto ao tronco.',
      'Empurre a barra para baixo até estender totalmente os cotovelos.',
      'Retorne controladamente até cerca de 90°–110° de flexão mantendo os ombros fixos.'
    ],
    cues: ['Punhos firmes', 'Ombros para baixo', 'Controle na subida']
  },
  {
    id: 'cat_triceps_frances',
    name: 'Tríceps francês (Halter ou polia)',
    aliases: ['overhead triceps extension', 'triceps acima da cabeca', 'frances'],
    primaryMuscle: 'triceps',
    secondaryMuscles: [],
    equipment: 'dumbbell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'triceps_ext',
    instructions: [
      'Sentado ou em pé, segure um halter com as duas mãos (ou a corda na polia) acima da cabeça.',
      'Mantenha os cotovelos próximos à cabeça e o abdômen contraído.',
      'Flexione os cotovelos descendo o peso atrás da nuca até alongar bem o tríceps.',
      'Estenda os braços para cima retornando ao topo.'
    ],
    cues: ['Enfatiza a cabeça longa do tríceps', 'Cotovelos estáveis', 'Evite arquear a lombar']
  },
  {
    id: 'cat_mergulho_triceps',
    name: 'Mergulho no banco ou paralelas (Tríceps)',
    aliases: ['triceps dip', 'bench dip', 'paralelas triceps', 'mergulho banco'],
    primaryMuscle: 'triceps',
    secondaryMuscles: ['chest', 'shoulders'],
    equipment: 'none',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 90,
    movementId: 'dip',
    instructions: [
      'Nas paralelas (ou apoiado no banco), mantenha o tronco o mais vertical possível.',
      'Desça flexionando os cotovelos para trás até cerca de 90°.',
      'Empurre para cima até estender os cotovelos contraindo o tríceps.'
    ],
    cues: ['Tronco mais ereto foca o tríceps', 'Cotovelos para trás', 'Não afunde demais os ombros']
  },
  {
    id: 'cat_rosca_punho',
    name: 'Rosca de punho',
    aliases: ['wrist curl', 'flexao de punho', 'antebraco'],
    primaryMuscle: 'forearms',
    secondaryMuscles: [],
    equipment: 'barbell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'curl',
    instructions: [
      'Sente-se e apoie os antebraços nas coxas ou em um banco com as palmas voltadas para cima e os punhos livres.',
      'Deixe a barra ou halteres descerem controladamente até a ponta dos dedos.',
      'Flexione os punhos para cima contraindo os flexores do antebraço.',
      'Desça lentamente e repita com cadência constante.'
    ],
    cues: ['Antebraços totalmente apoiados', 'Amplitude completa de punho', 'Movimento controlado']
  },
  {
    id: 'cat_rosca_inversa',
    name: 'Rosca inversa (Barra ou polia)',
    aliases: ['reverse curl', 'rosca pronada', 'antebraco barra'],
    primaryMuscle: 'forearms',
    secondaryMuscles: ['biceps'],
    equipment: 'barbell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'curl',
    instructions: [
      'Segure a barra reta ou W com pegada pronada (dorso das mãos voltado para cima).',
      'Mantenha os cotovelos fixos junto ao tronco.',
      'Flexione os cotovelos subindo a barra até a altura do peito mantendo os punhos firmes.',
      'Desça controladamente até a extensão completa.'
    ],
    cues: ['Punhos retos, sem dobrar para baixo', 'Cotovelos parados', 'Excelente para braquiorradial']
  },

  // ==================== PERNAS - QUADRÍCEPS (8) ====================
  {
    id: 'cat_agachamento_livre',
    name: 'Agachamento livre',
    aliases: ['squat', 'back squat', 'agachamento barra'],
    primaryMuscle: 'quadriceps',
    secondaryMuscles: ['glutes', 'hamstrings', 'lower_back', 'abdominals'],
    equipment: 'barbell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 150,
    movementId: 'squat',
    instructions: [
      'Apoie a barra firmemente sobre o trapézio, pés na largura dos ombros e pontas levemente abertas.',
      'Inspire profundo travando o abdômen (bracing).',
      'Desça flexionando joelhos e quadril simultaneamente mantendo o peso distribuído no meio do pé.',
      'Suba empurrando o chão com firmeza mantendo joelhos alinhados com a ponta dos pés.'
    ],
    cues: ['Joelhos acompanham a linha dos pés', 'Core travado', 'Desça até pelo menos paralelo com coluna neutra']
  },
  {
    id: 'cat_leg_press',
    name: 'Leg press',
    aliases: ['leg press 45', 'prensa de pernas'],
    primaryMuscle: 'quadriceps',
    secondaryMuscles: ['glutes', 'hamstrings'],
    equipment: 'machine',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 120,
    movementId: 'leg_press',
    instructions: [
      'Sente-se com lombar e glúteos completamente apoiados no encosto e posicione os pés na plataforma.',
      'Destrave a máquina e desça a plataforma controladamente até o limite em que a lombar não descola do banco.',
      'Empurre a plataforma de volta sem hiperestender ("travar") os joelhos no topo.'
    ],
    cues: ['Lombar sempre colada no banco', 'Não trave os joelhos no topo', 'Calcanhares firmes na plataforma']
  },
  {
    id: 'cat_cadeira_extensora',
    name: 'Cadeira extensora',
    aliases: ['leg extension', 'extensora'],
    primaryMuscle: 'quadriceps',
    secondaryMuscles: [],
    equipment: 'machine',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'leg_extension',
    instructions: [
      'Ajuste o encosto para que o eixo da máquina fique alinhado com a articulação do joelho e o rolo acima do tornozelo.',
      'Segure as alças laterais mantendo o quadril colado no assento.',
      'Estenda os joelhos completamente segurando 1 segundo no topo.',
      'Desça lentamente controlando a volta.'
    ],
    cues: ['Eixo da máquina alinhado ao joelho', 'Pausa curta na extensão', 'Descida lenta sem chutar o peso']
  },
  {
    id: 'cat_passada',
    name: 'Passada',
    aliases: ['lunge', 'walking lunge', 'afundo andando', 'avanco'],
    primaryMuscle: 'quadriceps',
    secondaryMuscles: ['glutes', 'hamstrings'],
    equipment: 'dumbbell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 90,
    movementId: 'lunge',
    instructions: [
      'Segure halteres ao lado do corpo (ou use peso corporal) e dê um passo firme à frente.',
      'Desça flexionando ambos os joelhos até o joelho de trás aproximar-se do chão.',
      'Mantenha o tronco ereto ou levemente inclinado e o calcanhar da frente apoiado.',
      'Empurre o chão com a perna da frente para avançar ou retornar.'
    ],
    cues: ['Passo na largura do quadril para equilíbrio', 'Joelho da frente estável', 'Empurre pelo pé inteiro']
  },
  {
    id: 'cat_agachamento_bulgaro',
    name: 'Agachamento búlgaro',
    aliases: ['bulgarian split squat', 'bulgaro', 'split squat'],
    primaryMuscle: 'quadriceps',
    secondaryMuscles: ['glutes', 'hamstrings'],
    equipment: 'dumbbell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 90,
    movementId: 'lunge',
    instructions: [
      'Apoie o peito do pé de trás em um banco e posicione o pé da frente a uma distância confortável.',
      'Segure os halteres ao lado do corpo com o core firme.',
      'Desça levando o joelho de trás em direção ao chão com controle.',
      'Empurre o solo com a perna da frente até retornar ao topo.'
    ],
    cues: ['80–90% do peso na perna da frente', 'Tronco ligeiramente inclinado ajuda nos glúteos', 'Controle na descida']
  },
  {
    id: 'cat_agachamento_hack',
    name: 'Agachamento Hack',
    aliases: ['hack squat', 'hack machine'],
    primaryMuscle: 'quadriceps',
    secondaryMuscles: ['glutes'],
    equipment: 'machine',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 120,
    movementId: 'squat',
    instructions: [
      'Encaixe os ombros sob as almofadas e apoie totalmente as costas no carrinho.',
      'Posicione os pés na plataforma com pontas levemente para fora e destrave o aparelho.',
      'Desça até grande flexão dos joelhos mantendo os calcanhares firmes.',
      'Empurre de volta sem travar os joelhos no topo.'
    ],
    cues: ['Costas e quadril apoiados', 'Grande amplitude de joelho', 'Cadência controlada']
  },
  {
    id: 'cat_agachamento_smith',
    name: 'Agachamento no Smith',
    aliases: ['smith squat', 'agachamento guiado'],
    primaryMuscle: 'quadriceps',
    secondaryMuscles: ['glutes', 'hamstrings'],
    equipment: 'machine',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 120,
    movementId: 'squat',
    instructions: [
      'Apoie a barra guiada no trapézio e dê um pequeno passo à frente para conforto articular.',
      'Destrave a barra girando os punhos e ative o abdômen.',
      'Desça controladamente até pelo menos 90° de flexão de joelhos.',
      'Suba empurrando o chão de forma firme e estável.'
    ],
    cues: ['Pés levemente à frente da linha da barra', 'Coluna neutra', 'Subida estável']
  },
  {
    id: 'cat_agachamento_calice',
    name: 'Agachamento cálice (Goblet squat)',
    aliases: ['goblet squat', 'agachamento halter frontal'],
    primaryMuscle: 'quadriceps',
    secondaryMuscles: ['glutes', 'abdominals'],
    equipment: 'dumbbell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 90,
    movementId: 'squat',
    instructions: [
      'Segure um halter verticalmente junto ao peito com as duas mãos e cotovelos apontados para baixo.',
      'Afaste os pés um pouco além da largura do quadril com pontas voltadas para fora.',
      'Agache mantendo o peito erguido e os cotovelos encaixando por dentro dos joelhos.',
      'Suba empurrando o chão com os pés firmes.'
    ],
    cues: ['Peito alto o tempo todo', 'Halter colado ao esterno', 'Excelente para amplitude profunda']
  },

  // ==================== PERNAS - POSTERIORES, GLÚTEOS, ADUT/ABDUT, PANTURRILHA (13) ====================
  {
    id: 'cat_stiff',
    name: 'Stiff',
    aliases: ['stiff leg deadlift', 'stiff barra', 'stiff halteres'],
    primaryMuscle: 'hamstrings',
    secondaryMuscles: ['glutes', 'lower_back', 'forearms'],
    equipment: 'barbell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 120,
    movementId: 'hip_hinge',
    instructions: [
      'Segure a barra à frente das coxas com pés na largura do quadril e joelhos apenas destravados (quase retos).',
      'Leve o quadril para trás inclinando o tronco enquanto a barra desliza rente às coxas e canelas.',
      'Desça até sentir forte alongamento nos posteriores sem arredondar a lombar.',
      'Suba empurrando o quadril à frente e contraindo glúteos e posteriores.'
    ],
    cues: ['Barra sempre colada nas pernas', 'Coluna perfeitamente neutra', 'Dobradiça de quadril, não flexão lombar']
  },
  {
    id: 'cat_rdl_halteres',
    name: 'Levantamento terra romeno (RDL) com halteres',
    aliases: ['rdl', 'romanian deadlift', 'terra romeno', 'stiff com halteres'],
    primaryMuscle: 'hamstrings',
    secondaryMuscles: ['glutes', 'lower_back'],
    equipment: 'dumbbell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 120,
    movementId: 'hip_hinge',
    instructions: [
      'Segure os halteres à frente das coxas com leve flexão fixa nos joelhos e escápulas firmes.',
      'Projete o quadril para trás mantendo os halteres próximos às pernas.',
      'Pare quando o quadril não recuar mais (geralmente no meio da canela), mantendo a coluna reta.',
      'Retorne empurrando o quadril para frente até ficar ereto.'
    ],
    cues: ['Pense em empurrar a parede atrás com o quadril', 'Pescoço alinhado com a coluna', 'Controle na descida']
  },
  {
    id: 'cat_mesa_flexora',
    name: 'Mesa flexora',
    aliases: ['lying leg curl', 'flexora deitada'],
    primaryMuscle: 'hamstrings',
    secondaryMuscles: ['calves'],
    equipment: 'machine',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'leg_curl',
    instructions: [
      'Deite de bruços com os joelhos logo fora da borda do banco e o rolo apoiado atrás dos tornozelos.',
      'Pressione o quadril contra o banco durante toda a série.',
      'Flexione os joelhos puxando o rolo em direção aos glúteos.',
      'Retorne lentamente sem deixar o peso bater no final.'
    ],
    cues: ['Não levante o quadril do banco', 'Pausa curta na contração', 'Descida em 2–3 segundos']
  },
  {
    id: 'cat_cadeira_flexora',
    name: 'Cadeira flexora',
    aliases: ['seated leg curl', 'flexora sentada'],
    primaryMuscle: 'hamstrings',
    secondaryMuscles: ['calves'],
    equipment: 'machine',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'leg_curl',
    instructions: [
      'Ajuste o encosto e trave firmemente o apoio sobre as coxas com o eixo alinhado ao joelho.',
      'Comece com as pernas estendidas e flexione os joelhos puxando o rolo para baixo/trás.',
      'Contraia os posteriores no fim do arco e retorne devagar.'
    ],
    cues: ['Trava bem justa nas coxas', 'Alongamento máximo no início', 'Movimento sem trancos']
  },
  {
    id: 'cat_flexora_em_pe',
    name: 'Flexora em pé unilateral',
    aliases: ['standing leg curl', 'flexora vertical'],
    primaryMuscle: 'hamstrings',
    secondaryMuscles: [],
    equipment: 'machine',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'leg_curl',
    instructions: [
      'Apoie o tronco e a coxa da perna ativa no aparelho mantendo o quadril neutro.',
      'Flexione o joelho levando o calcanhar em direção ao glúteo.',
      'Retorne controladamente até quase estender a perna e repita no outro lado.'
    ],
    cues: ['Quadril colado ao apoio', 'Não compense com a lombar', 'Foco unilateral']
  },
  {
    id: 'cat_elevacao_pelvica',
    name: 'Elevação pélvica',
    aliases: ['hip thrust', 'glute bridge', 'elevacao de quadril'],
    primaryMuscle: 'glutes',
    secondaryMuscles: ['hamstrings', 'quadriceps'],
    equipment: 'barbell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 90,
    movementId: 'hip_thrust',
    instructions: [
      'Apoie a parte inferior das escápulas em um banco firme e posicione a barra acolchoada sobre o quadril.',
      'Mantenha os pés afastados na largura do quadril de modo que as canelas fiquem verticais no topo.',
      'Empurre o quadril para cima até formar uma linha reta dos ombros aos joelhos, segurando 1 segundo no topo.',
      'Desça controladamente mantendo o queixo levemente recolhido.'
    ],
    cues: ['Olhar à frente (não jogue a cabeça para trás)', 'Canelas verticais no topo', 'Contraia forte os glúteos']
  },
  {
    id: 'cat_gluteo_polia',
    name: 'Glúteo na polia (Coice)',
    aliases: ['cable kickback', 'glute kickback', 'coice polia'],
    primaryMuscle: 'glutes',
    secondaryMuscles: ['hamstrings'],
    equipment: 'cable',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'hip_thrust',
    instructions: [
      'Prenda a tornozeleira na polia baixa, incline levemente o tronco apoiando as mãos na estrutura.',
      'Estenda a perna para trás contraindo o glúteo sem arquear a lombar.',
      'Retorne lentamente mantendo o core estável.'
    ],
    cues: ['Movimento vem do quadril, não da lombar', 'Pausa curta na extensão', 'Perna de apoio semiflexionada']
  },
  {
    id: 'cat_terra_sumo',
    name: 'Levantamento terra sumô',
    aliases: ['sumo deadlift', 'terra sumo'],
    primaryMuscle: 'glutes',
    secondaryMuscles: ['quadriceps', 'hamstrings', 'adductors', 'lower_back'],
    equipment: 'barbell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 150,
    movementId: 'hip_hinge',
    instructions: [
      'Afaste bem os pés com pontas voltadas para fora e segure a barra por dentro dos joelhos.',
      'Aproxime o quadril da barra mantendo o tronco mais ereto e os joelhos abertos.',
      'Empurre o chão afastando os pés para os lados até estender quadril e joelhos.',
      'Desça mantendo a barra colada às pernas.'
    ],
    cues: ['Joelhos abertos na linha dos pés', 'Peito alto', 'Barra rente às canelas']
  },
  {
    id: 'cat_cadeira_adutora',
    name: 'Cadeira adutora',
    aliases: ['hip adduction', 'adutora', 'aducao de quadril'],
    primaryMuscle: 'adductors',
    secondaryMuscles: [],
    equipment: 'machine',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'leg_extension',
    instructions: [
      'Sente-se com as costas apoiadas e ajuste a abertura inicial de forma confortável.',
      'Feche as pernas pressionando as almofadas internas com controle.',
      'Segure 1 segundo fechadas e abra lentamente resistindo ao retorno.'
    ],
    cues: ['Sem bater as placas', 'Controle na abertura', 'Quadril apoiado']
  },
  {
    id: 'cat_cadeira_abdutora',
    name: 'Cadeira abdutora',
    aliases: ['hip abduction', 'abdutora', 'abducao de quadril'],
    primaryMuscle: 'abductors',
    secondaryMuscles: ['glutes'],
    equipment: 'machine',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'leg_extension',
    instructions: [
      'Sente-se firme na máquina apoiando a parte lateral das coxas nas almofadas.',
      'Abra as pernas para fora contraindo o glúteo médio e máximo.',
      'Segure brevemente na abertura máxima e retorne devagar.'
    ],
    cues: ['Evite usar impulso do tronco', 'Pausa curta na abertura', 'Descida controlada']
  },
  {
    id: 'cat_panturrilha_em_pe',
    name: 'Panturrilha em pé',
    aliases: ['standing calf raise', 'gemeos em pe', 'panturrilha maquina'],
    primaryMuscle: 'calves',
    secondaryMuscles: [],
    equipment: 'machine',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'calf_raise',
    instructions: [
      'Apoie a ponta dos pés no degrau com os calcanhares livres e os joelhos estendidos (sem travar).',
      'Desça os calcanhares lentamente até alongar totalmente a panturrilha (pausa de 1s embaixo).',
      'Suba na ponta dos pés até contração máxima e repita sem quicar.'
    ],
    cues: ['Pausa curta no alongamento evita efeito mola', 'Amplitude máxima', 'Subida forte e descida lenta']
  },
  {
    id: 'cat_panturrilha_sentado',
    name: 'Panturrilha sentado',
    aliases: ['seated calf raise', 'soleo', 'gemeos sentado'],
    primaryMuscle: 'calves',
    secondaryMuscles: [],
    equipment: 'machine',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'calf_raise',
    instructions: [
      'Sente-se com as almofadas apoiadas logo acima dos joelhos e a ponta dos pés no suporte.',
      'Desça os calcanhares ao máximo alongando o sóleo.',
      'Eleve os calcanhares o mais alto possível segurando 1 segundo no topo.'
    ],
    cues: ['Foco no músculo sóleo', 'Zero quique no fundo', 'Cadência lenta']
  },
  {
    id: 'cat_panturrilha_leg_press',
    name: 'Panturrilha no leg press',
    aliases: ['calf press on leg press', 'panturrilha leg'],
    primaryMuscle: 'calves',
    secondaryMuscles: [],
    equipment: 'machine',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'calf_raise',
    instructions: [
      'Posicione apenas a ponta dos pés na borda inferior da plataforma do leg press.',
      'Mantenha os joelhos quase estendidos (destravados) e as travas de segurança posicionadas.',
      'Flexione e estenda os tornozelos em amplitude completa com controle.'
    ],
    cues: ['Nunca trave os joelhos', 'Pausa no alongamento', 'Pés bem apoiados na borda']
  },

  // ==================== ABDÔMEN / CORE (9) ====================
  {
    id: 'cat_abdominal_polia',
    name: 'Abdominal na polia',
    aliases: ['cable crunch', 'abdominal ajoelhado', 'crunch polia'],
    primaryMuscle: 'abdominals',
    secondaryMuscles: [],
    equipment: 'cable',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'core_flexion',
    instructions: [
      'Ajoelhe-se diante da polia alta segurando a corda ao lado das orelhas/testa.',
      'Trave o quadril fixo sobre os joelhos.',
      'Flexione a coluna levando as costelas em direção à pelve (enrolando o tronco) enquanto expira.',
      'Retorne devagar controlando o peso.'
    ],
    cues: ['Enrole a coluna, não apenas dobre o quadril', 'Mãos fixas junto à cabeça', 'Expire na contração']
  },
  {
    id: 'cat_elevacao_pernas',
    name: 'Elevação de pernas',
    aliases: ['leg raise', 'hanging leg raise', 'elevacao de pernas paralela', 'abdominal barra'],
    primaryMuscle: 'abdominals',
    secondaryMuscles: ['quadriceps'],
    equipment: 'none',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'core_flexion',
    instructions: [
      'Apoie-se na paralela ou pendure-se na barra fixa (ou deite no colchonete).',
      'Eleve as pernas (ou joelhos) enrolando a pelve para cima ao final do movimento.',
      'Desça controladamente sem balançar o corpo.'
    ],
    cues: ['Enrole o quadril no topo para ativar o abdômen', 'Controle total na descida', 'Sem balanço']
  },
  {
    id: 'cat_abdominal_infra',
    name: 'Abdominal infra',
    aliases: ['reverse crunch', 'abdominal inferior', 'infra no solo'],
    primaryMuscle: 'abdominals',
    secondaryMuscles: [],
    equipment: 'none',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'core_flexion',
    instructions: [
      'Deite de costas no colchonete com mãos ao lado do corpo e lombar pressionada no chão.',
      'Traga os joelhos em direção ao peito retirando ligeiramente o quadril do solo.',
      'Desça as pernas controladamente mantendo a lombar estável.'
    ],
    cues: ['Lombar colada no colchonete', 'Movimento curto e concentrado', 'Expire ao subir o quadril']
  },
  {
    id: 'cat_roda_abdominal',
    name: 'Roda abdominal',
    aliases: ['ab wheel', 'ab roller', 'rolinho abdominal'],
    primaryMuscle: 'abdominals',
    secondaryMuscles: ['shoulders', 'lats', 'lower_back'],
    equipment: 'other',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'core_flexion',
    instructions: [
      'Ajoelhe-se sobre um colchonete segurando a roda abdominal com braços estendidos.',
      'Contraia glúteos e abdômen fazendo leve retroversão pélvica (evita dor lombar).',
      'Role a roda à frente até onde conseguir manter a coluna firme sem afundar a lombar.',
      'Puxe de volta contraindo o abdômen e os dorsais.'
    ],
    cues: ['Nunca deixe a lombar ceder', 'Glúteos contraídos', 'Comece com amplitude curta e evolua']
  },
  {
    id: 'cat_prancha',
    name: 'Prancha',
    aliases: ['plank', 'prancha isométrica', 'prancha abdominal'],
    primaryMuscle: 'abdominals',
    secondaryMuscles: ['shoulders', 'lower_back', 'glutes'],
    equipment: 'none',
    type: 'timed',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'plank',
    instructions: [
      'Apoie os antebraços no chão com cotovelos alinhados sob os ombros e pontas dos pés no solo.',
      'Mantenha o corpo em linha reta da cabeça aos calcanhares.',
      'Contraia ativamente abdômen, glúteos e quadríceps mantendo respiração contínua.'
    ],
    cues: ['Quadril nem alto nem caído', 'Pense em puxar cotovelos em direção aos pés', 'Respire continuamente']
  },
  {
    id: 'cat_prancha_lateral',
    name: 'Prancha lateral',
    aliases: ['side plank', 'prancha obliquos'],
    primaryMuscle: 'abdominals',
    secondaryMuscles: ['shoulders', 'glutes'],
    equipment: 'none',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'plank',
    instructions: [
      'Deite de lado apoiando o antebraço sob o ombro com os pés empilhados ou um à frente do outro.',
      'Eleve o quadril alinhando tronco e pernas em linha reta.',
      'Execute pulsações controladas de quadril (ou sustente em isometria) e repita do outro lado.'
    ],
    cues: ['Ombro longe da orelha', 'Quadril alinhado sem girar para frente', 'Trabalha oblíquos e quadrado lombar']
  },
  {
    id: 'cat_abdominal_supra',
    name: 'Abdominal supra (Crunch)',
    aliases: ['crunch', 'abdominal tradicional', 'abdominal solo'],
    primaryMuscle: 'abdominals',
    secondaryMuscles: [],
    equipment: 'none',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'core_flexion',
    instructions: [
      'Deite de costas com joelhos flexionados e pés apoiados no chão.',
      'Apoie as mãos levemente atrás da cabeça ou cruzadas no peito.',
      'Retire as escápulas do chão aproximando as costelas do quadril sem puxar o pescoço.',
      'Retorne devagar mantendo o abdômen ativado.'
    ],
    cues: ['Não puxe o pescoço com as mãos', 'Movimento curto focado nas costelas', 'Expire na subida']
  },
  {
    id: 'cat_abdominal_bicicleta',
    name: 'Abdominal bicicleta',
    aliases: ['bicycle crunch', 'obliquos bicicleta'],
    primaryMuscle: 'abdominals',
    secondaryMuscles: [],
    equipment: 'none',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'core_flexion',
    instructions: [
      'Deite de costas, tire as escápulas do solo e mantenha as pernas elevadas.',
      'Gire o tronco levando o ombro em direção ao joelho oposto enquanto estende a outra perna.',
      'Alterne os lados de forma controlada, sem acelerar demais.'
    ],
    cues: ['Gire o tronco, não só o cotovelo', 'Ritmo controlado', 'Lombar próxima ao solo']
  },
  {
    id: 'cat_woodchopper',
    name: 'Rotação de tronco na polia (Woodchopper)',
    aliases: ['cable woodchopper', 'lenhador polia', 'rotacao obliquos'],
    primaryMuscle: 'abdominals',
    secondaryMuscles: ['shoulders'],
    equipment: 'cable',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'core_flexion',
    instructions: [
      'Posicione a polia na altura do peito ou ombros e fique de lado segurando a alça com ambas as mãos.',
      'Mantenha os braços estendidos e gire o tronco em arco usando os oblíquos e o quadril.',
      'Retorne lentamente resistindo à tração do cabo e repita do outro lado.'
    ],
    cues: ['Força vem da rotação do tronco, não dos braços', 'Pés firmes com pivô controlado', 'Core travado']
  },

  // ==================== CORPO INTEIRO E CARDIO (10) ====================
  {
    id: 'cat_kettlebell_swing',
    name: 'Kettlebell swing',
    aliases: ['kb swing', 'swing kettlebell'],
    primaryMuscle: 'full_body',
    secondaryMuscles: ['glutes', 'hamstrings', 'lower_back', 'shoulders'],
    equipment: 'kettlebell',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 90,
    movementId: 'hip_hinge',
    instructions: [
      'Com pés pouco além da largura dos ombros, leve o quadril para trás passando o kettlebell entre as pernas.',
      'Estenda o quadril de forma explosiva contraindo glúteos e abdômen para projetar o peso à altura do peito.',
      'Deixe o kettlebell retornar guiado pelo quadril sem agachar excessivamente.'
    ],
    cues: ['Braços funcionam como cordas', 'Potência vem do quadril', 'Coluna neutra sempre']
  },
  {
    id: 'cat_farmers_walk',
    name: "Caminhada do fazendeiro (Farmer's walk)",
    aliases: ['farmers walk', 'carregada', 'caminhada com halteres'],
    primaryMuscle: 'full_body',
    secondaryMuscles: ['forearms', 'traps', 'abdominals'],
    equipment: 'dumbbell',
    type: 'timed',
    durationUnit: 's',
    defaultRest: 90,
    movementId: 'cardio',
    instructions: [
      'Segure um halter ou kettlebell pesado em cada mão ao lado do corpo.',
      'Mantenha peito alto, ombros encaixados para trás e abdômen travado.',
      'Caminhe com passos firmes e curtos sem inclinar o tronco lateralmente.'
    ],
    cues: ['Postura ereta', 'Pegada forte', 'Passos constantes e controlados']
  },
  {
    id: 'cat_burpee',
    name: 'Burpee',
    aliases: ['burpees', 'condicionamento'],
    primaryMuscle: 'full_body',
    secondaryMuscles: ['chest', 'quadriceps', 'cardio'],
    equipment: 'none',
    type: 'strength',
    durationUnit: 's',
    defaultRest: 60,
    movementId: 'cardio',
    instructions: [
      'Agache apoiando as mãos no chão e leve os pés para trás entrando em prancha.',
      'Opcionalmente faça uma flexão até o peito tocar o chão.',
      'Traga os pés de volta perto das mãos e salte estendendo o corpo para cima.'
    ],
    cues: ['Mantenha ritmo sustentável', 'Aterrisse com joelhos macios', 'Core ativo na prancha']
  },
  {
    id: 'cat_cardio_moderado',
    name: 'Cardio moderado',
    aliases: ['cardio', 'aerobico moderado', 'zona 2', 'esteira moderada'],
    primaryMuscle: 'cardio',
    secondaryMuscles: [],
    equipment: 'other',
    type: 'timed',
    durationUnit: 'min',
    defaultRest: 60,
    movementId: 'cardio',
    instructions: [
      'Escolha sua modalidade preferida (esteira, bicicleta, elíptico, escada ou caminhada rápida).',
      'Mantenha intensidade moderada constante (Zona 2–3: respiração acelerada, mas ainda conseguindo falar frases curtas).',
      'Faça 3–5 minutos de aquecimento gradual e desaquecimento no final.'
    ],
    cues: ['Ritmo constante', 'Postura relaxada', 'Hidrate-se regularmente']
  },
  {
    id: 'cat_cardio_leve',
    name: 'Cardio leve',
    aliases: ['recuperacao ativa', 'caminhada leve', 'aerobico leve'],
    primaryMuscle: 'cardio',
    secondaryMuscles: [],
    equipment: 'other',
    type: 'timed',
    durationUnit: 'min',
    defaultRest: 60,
    movementId: 'cardio',
    instructions: [
      'Execute caminhada, pedalada leve ou elíptico em esforço confortável.',
      'Ideal para recuperação ativa, saúde cardiovascular e gasto calórico sem gerar fadiga muscular alta.'
    ],
    cues: ['Esforço conversacional', 'Sem fadiga excessiva nas pernas', 'Consistência acima da intensidade']
  },
  {
    id: 'cat_esteira',
    name: 'Esteira (Caminhada inclinada ou corrida)',
    aliases: ['treadmill', 'corrida esteira', 'caminhada inclinada'],
    primaryMuscle: 'cardio',
    secondaryMuscles: ['calves', 'quadriceps', 'glutes'],
    equipment: 'machine',
    type: 'timed',
    durationUnit: 'min',
    defaultRest: 60,
    movementId: 'cardio',
    instructions: [
      'Ajuste velocidade e inclinação conforme seu objetivo (caminhada inclinada ou corrida).',
      'Evite segurar nos apoios laterais durante a inclinação para manter o gasto real e a postura.',
      'Mantenha passadas cadenciadas e olhar à frente.'
    ],
    cues: ['Não segure no corrimão', 'Braços acompanhando o ritmo', 'Aqueça antes de acelerar']
  },
  {
    id: 'cat_bicicleta',
    name: 'Bicicleta ergométrica',
    aliases: ['stationary bike', 'bike', 'spinning', 'ciclismo indoor'],
    primaryMuscle: 'cardio',
    secondaryMuscles: ['quadriceps', 'calves'],
    equipment: 'machine',
    type: 'timed',
    durationUnit: 'min',
    defaultRest: 60,
    movementId: 'cardio',
    instructions: [
      'Regule o selim na altura do osso do quadril para manter leve flexão de joelho na parte baixa da pedalada.',
      'Ajuste a resistência para manter cadência confortável entre 70 e 95 RPM.',
      'Mantenha ombros relaxados e tronco estável.'
    ],
    cues: ['Altura correta do selim protege os joelhos', 'Cadência constante', 'Baixo impacto articular']
  },
  {
    id: 'cat_eliptico',
    name: 'Elíptico (Transport)',
    aliases: ['elliptical', 'transport'],
    primaryMuscle: 'cardio',
    secondaryMuscles: ['quadriceps', 'glutes'],
    equipment: 'machine',
    type: 'timed',
    durationUnit: 'min',
    defaultRest: 60,
    movementId: 'cardio',
    instructions: [
      'Apoie os pés inteiros nos pedais e segure as hastes móveis para integrar membros superiores.',
      'Ajuste resistência suficiente para não "patinar" sem controle.',
      'Mantenha postura ereta e ritmo fluido.'
    ],
    cues: ['Calcanhares apoiados', 'Zero impacto nos joelhos', 'Use braços e pernas em conjunto']
  },
  {
    id: 'cat_escada',
    name: 'Escada ergométrica (StairMaster)',
    aliases: ['stairmaster', 'simulador de escada', 'escada'],
    primaryMuscle: 'cardio',
    secondaryMuscles: ['glutes', 'quadriceps', 'calves'],
    equipment: 'machine',
    type: 'timed',
    durationUnit: 'min',
    defaultRest: 60,
    movementId: 'cardio',
    instructions: [
      'Selecione uma velocidade constante e pise com o pé inteiro nos degraus.',
      'Mantenha o tronco ereto usando o corrimão apenas para equilíbrio leve (sem apoiar o peso do corpo).'
    ],
    cues: ['Não debruce sobre o painel', 'Empurre pelo calcanhar para recrutar glúteos', 'Ritmo sustentável']
  },
  {
    id: 'cat_remo_ergometro',
    name: 'Remo ergômetro (Rowing)',
    aliases: ['rowing machine', 'remo indoor', 'ergometro'],
    primaryMuscle: 'cardio',
    secondaryMuscles: ['upper_back', 'lats', 'quadriceps'],
    equipment: 'machine',
    type: 'timed',
    durationUnit: 'min',
    defaultRest: 60,
    movementId: 'row_horizontal',
    instructions: [
      'Prenda os pés e inicie a remada empurrando com as pernas primeiro, inclinando levemente o tronco e só então puxando o pegador até o baixo peito.',
      'Retorne na ordem inversa: estenda os braços, incline o tronco à frente e flexione os joelhos.'
    ],
    cues: ['Sequência: Pernas -> Tronco -> Braços', 'Volta: Braços -> Tronco -> Pernas', 'Coluna neutra']
  }
]);
