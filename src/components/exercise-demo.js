import { esc } from '../utils/format.js';

const MOVEMENT_TEMPLATES = {
  press_horizontal: {
    label: 'Empurrar horizontal',
    svg: `
      <line x1="26" y1="114" x2="194" y2="114" class="demo-floor" />
      <!-- Banco -->
      <rect x="48" y="88" width="118" height="8" rx="3" class="demo-equip" />
      <line x1="60" y1="96" x2="60" y2="114" class="demo-equip-stroke" />
      <line x1="154" y1="96" x2="154" y2="114" class="demo-equip-stroke" />
      <!-- Atleta deitado -->
      <circle cx="64" cy="78" r="9" class="demo-body" />
      <line x1="74" y1="84" x2="136" y2="84" class="demo-body-thick" />
      <line x1="136" y1="84" x2="162" y2="88" class="demo-body-stroke" />
      <line x1="162" y1="88" x2="166" y2="113" class="demo-body-stroke" />
      <!-- Barra + braços animados -->
      <g class="demo-anim-updown">
        <line x1="94" y1="82" x2="94" y2="48" class="demo-accent-stroke" />
        <line x1="66" y1="46" x2="124" y2="46" class="demo-bar" />
        <rect x="62" y="37" width="6" height="18" rx="2" class="demo-plate" />
        <rect x="122" y="37" width="6" height="18" rx="2" class="demo-plate" />
      </g>
      <path d="M142 54 L142 36 M137 41 L142 35 L147 41" class="demo-arrow" />
    `
  },
  press_incline: {
    label: 'Empurrar inclinado',
    svg: `
      <line x1="26" y1="118" x2="194" y2="118" class="demo-floor" />
      <!-- Banco inclinado 35° -->
      <line x1="58" y1="68" x2="118" y2="96" class="demo-equip-thick" />
      <line x1="118" y1="96" x2="152" y2="96" class="demo-equip-thick" />
      <line x1="78" y1="80" x2="78" y2="118" class="demo-equip-stroke" />
      <line x1="142" y1="96" x2="142" y2="118" class="demo-equip-stroke" />
      <!-- Atleta inclinado -->
      <circle cx="68" cy="56" r="9" class="demo-body" />
      <line x1="76" y1="64" x2="120" y2="90" class="demo-body-thick" />
      <line x1="120" y1="90" x2="152" y2="92" class="demo-body-stroke" />
      <line x1="152" y1="92" x2="156" y2="117" class="demo-body-stroke" />
      <!-- Halter animado -->
      <g class="demo-anim-updown">
        <line x1="92" y1="72" x2="98" y2="38" class="demo-accent-stroke" />
        <rect x="84" y="32" width="28" height="8" rx="3" class="demo-plate" />
      </g>
      <path d="M134 50 L134 32 M129 37 L134 31 L139 37" class="demo-arrow" />
    `
  },
  press_vertical: {
    label: 'Empurrar vertical',
    svg: `
      <line x1="26" y1="120" x2="194" y2="120" class="demo-floor" />
      <!-- Atleta em pé -->
      <circle cx="110" cy="40" r="9" class="demo-body" />
      <line x1="110" y1="50" x2="110" y2="86" class="demo-body-thick" />
      <line x1="110" y1="86" x2="98" y2="119" class="demo-body-stroke" />
      <line x1="110" y1="86" x2="122" y2="119" class="demo-body-stroke" />
      <!-- Barra + braços empurrando acima da cabeça -->
      <g class="demo-anim-updown">
        <line x1="92" y1="56" x2="88" y2="24" class="demo-accent-stroke" />
        <line x1="128" y1="56" x2="132" y2="24" class="demo-accent-stroke" />
        <line x1="68" y1="24" x2="152" y2="24" class="demo-bar" />
        <rect x="64" y="16" width="6" height="16" rx="2" class="demo-plate" />
        <rect x="150" y="16" width="6" height="16" rx="2" class="demo-plate" />
      </g>
      <path d="M168 46 L168 24 M163 29 L168 23 L173 29" class="demo-arrow" />
    `
  },
  fly: {
    label: 'Abertura / Crucifixo',
    svg: `
      <line x1="26" y1="120" x2="194" y2="120" class="demo-floor" />
      <!-- Torres de polia -->
      <line x1="38" y1="20" x2="38" y2="120" class="demo-equip-stroke" />
      <line x1="182" y1="20" x2="182" y2="120" class="demo-equip-stroke" />
      <!-- Tronco frontal -->
      <circle cx="110" cy="36" r="9" class="demo-body" />
      <line x1="110" y1="46" x2="110" y2="86" class="demo-body-thick" />
      <line x1="110" y1="86" x2="100" y2="119" class="demo-body-stroke" />
      <line x1="110" y1="86" x2="120" y2="119" class="demo-body-stroke" />
      <!-- Braço esquerdo abrindo/fechando -->
      <g class="demo-anim-fly-left">
        <path d="M102 54 Q80 56 64 62" class="demo-accent-stroke" fill="none" />
        <circle cx="62" cy="62" r="4" class="demo-plate" />
      </g>
      <!-- Braço direito abrindo/fechando -->
      <g class="demo-anim-fly-right">
        <path d="M118 54 Q140 56 156 62" class="demo-accent-stroke" fill="none" />
        <circle cx="158" cy="62" r="4" class="demo-plate" />
      </g>
    `
  },
  dip: {
    label: 'Mergulho em paralelas',
    svg: `
      <line x1="26" y1="122" x2="194" y2="122" class="demo-floor" />
      <!-- Paralelas -->
      <line x1="72" y1="54" x2="148" y2="54" class="demo-equip-thick" />
      <line x1="78" y1="54" x2="78" y2="122" class="demo-equip-stroke" />
      <line x1="142" y1="54" x2="142" y2="122" class="demo-equip-stroke" />
      <!-- Corpo subindo e descendo -->
      <g class="demo-anim-updown">
        <circle cx="110" cy="34" r="9" class="demo-body" />
        <line x1="110" y1="44" x2="110" y2="82" class="demo-body-thick" />
        <line x1="94" y1="50" x2="90" y2="66" class="demo-accent-stroke" />
        <line x1="126" y1="50" x2="130" y2="66" class="demo-accent-stroke" />
        <path d="M110 82 L106 102 L114 106" class="demo-body-stroke" fill="none" />
      </g>
    `
  },
  pulldown: {
    label: 'Puxar vertical',
    svg: `
      <line x1="26" y1="122" x2="194" y2="122" class="demo-floor" />
      <!-- Polia alta -->
      <line x1="56" y1="14" x2="164" y2="14" class="demo-equip-thick" />
      <line x1="110" y1="14" x2="110" y2="34" class="demo-equip-stroke" stroke-dasharray="3 3" />
      <!-- Banco -->
      <rect x="90" y="96" width="40" height="7" rx="3" class="demo-equip" />
      <!-- Atleta sentado -->
      <circle cx="110" cy="52" r="9" class="demo-body" />
      <line x1="110" y1="62" x2="110" y2="95" class="demo-body-thick" />
      <line x1="100" y1="98" x2="94" y2="121" class="demo-body-stroke" />
      <line x1="120" y1="98" x2="126" y2="121" class="demo-body-stroke" />
      <!-- Barra puxando verticalmente -->
      <g class="demo-anim-pulldown">
        <line x1="76" y1="30" x2="144" y2="30" class="demo-bar" />
        <line x1="84" y1="30" x2="98" y2="64" class="demo-accent-stroke" />
        <line x1="136" y1="30" x2="122" y2="64" class="demo-accent-stroke" />
      </g>
      <path d="M168 30 L168 54 M163 49 L168 55 L173 49" class="demo-arrow" />
    `
  },
  row_horizontal: {
    label: 'Puxar horizontal',
    svg: `
      <line x1="26" y1="120" x2="194" y2="120" class="demo-floor" />
      <!-- Atleta inclinado para remada -->
      <circle cx="72" cy="48" r="9" class="demo-body" />
      <line x1="80" y1="54" x2="132" y2="76" class="demo-body-thick" />
      <line x1="132" y1="76" x2="124" y2="119" class="demo-body-stroke" />
      <line x1="132" y1="76" x2="144" y2="119" class="demo-body-stroke" />
      <!-- Braço + barra remando -->
      <g class="demo-anim-updown">
        <line x1="94" y1="62" x2="90" y2="96" class="demo-accent-stroke" />
        <circle cx="90" cy="98" r="8" class="demo-plate" />
      </g>
      <path d="M56 96 L56 72 M51 77 L56 71 L61 77" class="demo-arrow" />
    `
  },
  face_pull: {
    label: 'Puxada alta com rotação externa',
    svg: `
      <line x1="26" y1="120" x2="194" y2="120" class="demo-floor" />
      <!-- Coluna da polia -->
      <line x1="42" y1="18" x2="42" y2="120" class="demo-equip-thick" />
      <circle cx="46" cy="42" r="4" class="demo-equip" />
      <!-- Atleta em pé -->
      <circle cx="144" cy="40" r="9" class="demo-body" />
      <line x1="144" y1="50" x2="144" y2="86" class="demo-body-thick" />
      <line x1="144" y1="86" x2="134" y2="119" class="demo-body-stroke" />
      <line x1="144" y1="86" x2="156" y2="119" class="demo-body-stroke" />
      <!-- Cabo e braço puxando horizontalmente para o rosto -->
      <g class="demo-anim-pull-x">
        <line x1="48" y1="42" x2="114" y2="42" class="demo-equip-stroke" stroke-dasharray="3 3" />
        <line x1="140" y1="54" x2="114" y2="42" class="demo-accent-stroke" />
        <circle cx="114" cy="42" r="4.5" class="demo-plate" />
      </g>
      <path d="M74 62 L98 62 M93 57 L99 62 L93 67" class="demo-arrow" />
    `
  },
  shrug: {
    label: 'Elevação escapular',
    svg: `
      <line x1="26" y1="120" x2="194" y2="120" class="demo-floor" />
      <circle cx="110" cy="36" r="9" class="demo-body" />
      <line x1="110" y1="46" x2="110" y2="86" class="demo-body-thick" />
      <line x1="110" y1="86" x2="100" y2="119" class="demo-body-stroke" />
      <line x1="110" y1="86" x2="120" y2="119" class="demo-body-stroke" />
      <g class="demo-anim-shrug">
        <line x1="94" y1="52" x2="126" y2="52" class="demo-accent-stroke" />
        <line x1="94" y1="52" x2="90" y2="92" class="demo-accent-stroke" />
        <line x1="126" y1="52" x2="130" y2="92" class="demo-accent-stroke" />
        <rect x="83" y="90" width="14" height="7" rx="2" class="demo-plate" />
        <rect x="123" y="90" width="14" height="7" rx="2" class="demo-plate" />
      </g>
    `
  },
  lateral_raise: {
    label: 'Abdução lateral de ombros',
    svg: `
      <line x1="26" y1="120" x2="194" y2="120" class="demo-floor" />
      <circle cx="110" cy="36" r="9" class="demo-body" />
      <line x1="110" y1="46" x2="110" y2="86" class="demo-body-thick" />
      <line x1="110" y1="86" x2="100" y2="119" class="demo-body-stroke" />
      <line x1="110" y1="86" x2="120" y2="119" class="demo-body-stroke" />
      <!-- Braço esquerdo -->
      <g class="demo-anim-raise-left">
        <line x1="102" y1="52" x2="76" y2="76" class="demo-accent-stroke" />
        <circle cx="74" cy="78" r="5" class="demo-plate" />
      </g>
      <!-- Braço direito -->
      <g class="demo-anim-raise-right">
        <line x1="118" y1="52" x2="144" y2="76" class="demo-accent-stroke" />
        <circle cx="146" cy="78" r="5" class="demo-plate" />
      </g>
    `
  },
  curl: {
    label: 'Flexão de cotovelo',
    svg: `
      <line x1="26" y1="120" x2="194" y2="120" class="demo-floor" />
      <circle cx="104" cy="34" r="9" class="demo-body" />
      <line x1="104" y1="44" x2="104" y2="86" class="demo-body-thick" />
      <line x1="104" y1="86" x2="96" y2="119" class="demo-body-stroke" />
      <line x1="104" y1="86" x2="114" y2="119" class="demo-body-stroke" />
      <!-- Úmero fixo -->
      <line x1="104" y1="50" x2="106" y2="76" class="demo-body-stroke" />
      <!-- Antebraço girando ao redor do cotovelo (106,76) -->
      <g class="demo-anim-curl">
        <line x1="106" y1="76" x2="132" y2="82" class="demo-accent-stroke" />
        <circle cx="135" cy="83" r="6" class="demo-plate" />
      </g>
    `
  },
  triceps_ext: {
    label: 'Extensão de cotovelo',
    svg: `
      <line x1="26" y1="120" x2="194" y2="120" class="demo-floor" />
      <!-- Polia alta -->
      <line x1="156" y1="16" x2="156" y2="120" class="demo-equip-stroke" />
      <line x1="126" y1="16" x2="156" y2="16" class="demo-equip-thick" />
      <!-- Atleta -->
      <circle cx="98" cy="36" r="9" class="demo-body" />
      <line x1="98" y1="46" x2="98" y2="86" class="demo-body-thick" />
      <line x1="98" y1="86" x2="90" y2="119" class="demo-body-stroke" />
      <line x1="98" y1="86" x2="108" y2="119" class="demo-body-stroke" />
      <!-- Úmero fixo -->
      <line x1="98" y1="52" x2="104" y2="74" class="demo-body-stroke" />
      <!-- Antebraço estendendo para baixo -->
      <g class="demo-anim-triceps">
        <line x1="104" y1="74" x2="132" y2="72" class="demo-accent-stroke" />
        <circle cx="134" cy="72" r="5" class="demo-plate" />
      </g>
    `
  },
  squat: {
    label: 'Padrão agachamento',
    svg: `
      <line x1="26" y1="120" x2="194" y2="120" class="demo-floor" />
      <!-- Pés fixos -->
      <line x1="94" y1="118" x2="112" y2="118" class="demo-body-stroke" />
      <!-- Corpo agachando -->
      <g class="demo-anim-squat">
        <circle cx="110" cy="34" r="9" class="demo-body" />
        <line x1="94" y1="44" x2="126" y2="44" class="demo-bar" />
        <circle cx="92" cy="44" r="6" class="demo-plate" />
        <circle cx="128" cy="44" r="6" class="demo-plate" />
        <line x1="110" y1="44" x2="104" y2="78" class="demo-body-thick" />
        <path d="M104 78 L122 96 L104 117" class="demo-accent-stroke" fill="none" />
      </g>
      <path d="M156 50 L156 76 M151 71 L156 77 L161 71" class="demo-arrow" />
    `
  },
  leg_press: {
    label: 'Empurrar pernas (45°)',
    svg: `
      <line x1="26" y1="120" x2="194" y2="120" class="demo-floor" />
      <!-- Encosto inclinado -->
      <line x1="48" y1="74" x2="90" y2="104" class="demo-equip-thick" />
      <line x1="90" y1="104" x2="112" y2="104" class="demo-equip-thick" />
      <!-- Atleta -->
      <circle cx="58" cy="64" r="8.5" class="demo-body" />
      <line x1="65" y1="72" x2="96" y2="96" class="demo-body-thick" />
      <!-- Plataforma móvel diagonal -->
      <g class="demo-anim-legpress">
        <line x1="96" y1="96" x2="146" y2="54" class="demo-accent-stroke" />
        <line x1="138" y1="36" x2="164" y2="66" class="demo-bar" />
        <circle cx="158" cy="46" r="7" class="demo-plate" />
      </g>
    `
  },
  lunge: {
    label: 'Agachamento unilateral / Afundo',
    svg: `
      <line x1="26" y1="120" x2="194" y2="120" class="demo-floor" />
      <g class="demo-anim-squat">
        <circle cx="110" cy="36" r="9" class="demo-body" />
        <line x1="110" y1="46" x2="110" y2="80" class="demo-body-thick" />
        <!-- Perna frente -->
        <path d="M110 80 L136 92 L136 118" class="demo-accent-stroke" fill="none" />
        <!-- Perna trás -->
        <path d="M110 80 L90 104 L74 114" class="demo-body-stroke" fill="none" />
        <!-- Halteres -->
        <circle cx="102" cy="84" r="5" class="demo-plate" />
        <circle cx="118" cy="84" r="5" class="demo-plate" />
      </g>
    `
  },
  hip_hinge: {
    label: 'Dobradiça de quadril',
    svg: `
      <line x1="26" y1="120" x2="194" y2="120" class="demo-floor" />
      <!-- Pernas semifixas -->
      <line x1="116" y1="80" x2="112" y2="119" class="demo-body-stroke" />
      <line x1="120" y1="80" x2="124" y2="119" class="demo-body-stroke" />
      <!-- Tronco articulando no quadril (118,80) -->
      <g class="demo-anim-hinge">
        <line x1="118" y1="80" x2="94" y2="44" class="demo-body-thick" />
        <circle cx="88" cy="36" r="9" class="demo-body" />
        <line x1="98" y1="50" x2="94" y2="96" class="demo-accent-stroke" />
        <circle cx="94" cy="100" r="8" class="demo-plate" />
      </g>
    `
  },
  hip_thrust: {
    label: 'Extensão de quadril',
    svg: `
      <line x1="26" y1="118" x2="194" y2="118" class="demo-floor" />
      <!-- Banco atrás -->
      <rect x="38" y="76" width="34" height="42" rx="4" class="demo-equip" />
      <!-- Perna apoiada -->
      <line x1="146" y1="86" x2="152" y2="117" class="demo-body-stroke" />
      <!-- Quadril elevando -->
      <g class="demo-anim-thrust">
        <circle cx="62" cy="64" r="8.5" class="demo-body" />
        <line x1="70" y1="74" x2="112" y2="82" class="demo-body-thick" />
        <line x1="112" y1="82" x2="146" y2="84" class="demo-accent-stroke" />
        <circle cx="112" cy="74" r="8" class="demo-plate" />
      </g>
      <path d="M112 52 L112 34 M107 39 L112 33 L117 39" class="demo-arrow" />
    `
  },
  leg_extension: {
    label: 'Extensão de joelhos / Isolamento de pernas',
    svg: `
      <line x1="26" y1="120" x2="194" y2="120" class="demo-floor" />
      <!-- Cadeira -->
      <rect x="56" y="78" width="52" height="8" rx="3" class="demo-equip" />
      <rect x="54" y="42" width="8" height="40" rx="3" class="demo-equip" />
      <!-- Atleta sentado -->
      <circle cx="72" cy="38" r="8.5" class="demo-body" />
      <line x1="72" y1="48" x2="74" y2="76" class="demo-body-thick" />
      <line x1="74" y1="76" x2="108" y2="76" class="demo-body-stroke" />
      <!-- Canela estendendo a partir do joelho (108,76) -->
      <g class="demo-anim-legext">
        <line x1="108" y1="76" x2="112" y2="112" class="demo-accent-stroke" />
        <circle cx="114" cy="108" r="5" class="demo-plate" />
      </g>
    `
  },
  leg_curl: {
    label: 'Flexão de joelhos',
    svg: `
      <line x1="26" y1="120" x2="194" y2="120" class="demo-floor" />
      <!-- Mesa -->
      <rect x="44" y="84" width="112" height="8" rx="3" class="demo-equip" />
      <!-- Atleta de bruços -->
      <circle cx="56" cy="72" r="8.5" class="demo-body" />
      <line x1="65" y1="78" x2="114" y2="78" class="demo-body-thick" />
      <line x1="114" y1="78" x2="146" y2="80" class="demo-body-stroke" />
      <!-- Canela flexionando a partir do joelho (146,80) -->
      <g class="demo-anim-legcurl">
        <line x1="146" y1="80" x2="180" y2="82" class="demo-accent-stroke" />
        <circle cx="176" cy="77" r="5" class="demo-plate" />
      </g>
    `
  },
  calf_raise: {
    label: 'Flexão plantar (Panturrilha)',
    svg: `
      <line x1="26" y1="120" x2="194" y2="120" class="demo-floor" />
      <!-- Degrau -->
      <rect x="88" y="106" width="46" height="14" rx="2" class="demo-equip" />
      <!-- Corpo subindo na ponta dos pés -->
      <g class="demo-anim-calf">
        <circle cx="110" cy="26" r="8.5" class="demo-body" />
        <line x1="110" y1="36" x2="110" y2="72" class="demo-body-thick" />
        <line x1="110" y1="72" x2="110" y2="104" class="demo-accent-stroke" />
        <line x1="98" y1="106" x2="118" y2="104" class="demo-bar" />
      </g>
      <path d="M150 96 L150 74 M145 79 L150 73 L155 79" class="demo-arrow" />
    `
  },
  core_flexion: {
    label: 'Flexão de tronco / Core',
    svg: `
      <line x1="26" y1="114" x2="194" y2="114" class="demo-floor" />
      <!-- Pernas dobradas -->
      <path d="M114 106 L138 80 L158 112" class="demo-body-stroke" fill="none" />
      <!-- Tronco enrolando a partir do quadril (114,106) -->
      <g class="demo-anim-crunch">
        <line x1="114" y1="106" x2="72" y2="96" class="demo-accent-stroke" />
        <circle cx="62" cy="92" r="8.5" class="demo-body" />
      </g>
    `
  },
  plank: {
    label: 'Estabilização isométrica (Prancha)',
    svg: `
      <line x1="26" y1="112" x2="194" y2="112" class="demo-floor" />
      <!-- Corpo em prancha rígida -->
      <circle cx="54" cy="74" r="8.5" class="demo-body" />
      <path d="M62 80 L64 108 L80 108" class="demo-body-stroke" fill="none" />
      <line x1="64" y1="80" x2="162" y2="106" class="demo-body-thick" />
      <!-- Zona de core pulsando -->
      <ellipse cx="104" cy="91" rx="18" ry="6" transform="rotate(15 104 91)" class="demo-anim-pulse" />
      <line x1="162" y1="106" x2="162" y2="112" class="demo-body-stroke" />
    `
  },
  cardio: {
    label: 'Condicionamento / Cardio',
    svg: `
      <line x1="26" y1="118" x2="194" y2="118" class="demo-floor" />
      <g class="demo-anim-cardio">
        <circle cx="114" cy="34" r="8.5" class="demo-body" />
        <line x1="112" y1="44" x2="104" y2="76" class="demo-body-thick" />
        <path d="M108 52 L130 62" class="demo-body-stroke" />
        <path d="M108 52 L88 64" class="demo-body-stroke" />
        <path d="M104 76 L126 94 L118 115" class="demo-accent-stroke" fill="none" />
        <path d="M104 76 L86 96 L74 108" class="demo-body-stroke" fill="none" />
      </g>
      <path d="M36 52 L54 52 L60 38 L66 64 L72 52 L84 52" class="demo-ecg" fill="none" />
    `
  },
  generic: {
    label: 'Execução controlada',
    svg: `
      <line x1="26" y1="116" x2="194" y2="116" class="demo-floor" />
      <g class="demo-anim-updown">
        <line x1="72" y1="70" x2="148" y2="70" class="demo-bar" />
        <rect x="64" y="54" width="10" height="32" rx="3" class="demo-plate" />
        <rect x="146" y="54" width="10" height="32" rx="3" class="demo-plate" />
        <rect x="54" y="60" width="8" height="20" rx="2" class="demo-equip" />
        <rect x="158" y="60" width="8" height="20" rx="2" class="demo-equip" />
      </g>
    `
  }
};

export const AVAILABLE_MOVEMENT_IDS = Object.freeze(Object.keys(MOVEMENT_TEMPLATES));

/**
 * Web Component <app-exercise-demo>
 * Exibe animação vetorial SVG autoral do padrão biomecânico do exercício,
 * com botão pausar/reproduzir e respeito automático a prefers-reduced-motion.
 */
export class ExerciseDemoElement extends HTMLElement {
  constructor() {
    super();
    this._movementId = 'generic';
    this._paused = false;
  }

  connectedCallback() {
    if (this.getAttribute('movement')) {
      this._movementId = this.getAttribute('movement');
    }
    this.render();
  }

  set movement(id) {
    this._movementId = MOVEMENT_TEMPLATES[id] ? id : 'generic';
    this.render();
  }

  render() {
    const tpl = MOVEMENT_TEMPLATES[this._movementId] || MOVEMENT_TEMPLATES.generic;

    this.innerHTML = `
      <div class="exercise-demo-box ${this._paused ? 'is-paused' : ''}">
        <div class="exercise-demo-top">
          <span class="badge">${esc(tpl.label)}</span>
          <button type="button" class="btn btn-ghost btn-sm demo-toggle-btn" aria-pressed="${this._paused ? 'true' : 'false'}">
            ${this._paused ? '▶ Animar' : '⏸ Pausar'}
          </button>
        </div>
        <svg class="exercise-demo-svg" viewBox="0 0 220 132" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Demonstração animada: ${esc(tpl.label)}">
          ${tpl.svg}
        </svg>
      </div>
    `;

    const toggleBtn = this.querySelector('.demo-toggle-btn');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        this._paused = !this._paused;
        const box = this.querySelector('.exercise-demo-box');
        if (box) box.classList.toggle('is-paused', this._paused);
        toggleBtn.setAttribute('aria-pressed', this._paused ? 'true' : 'false');
        toggleBtn.textContent = this._paused ? '▶ Animar' : '⏸ Pausar';
      });
    }
  }
}

customElements.define('app-exercise-demo', ExerciseDemoElement);
