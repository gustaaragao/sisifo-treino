import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StyleSheet,
  View
} from 'react-native';
import Svg, {
  Circle,
  Ellipse,
  G,
  Line,
  Path,
  Rect
} from 'react-native-svg';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { colors, radius, spacing } from '@/theme/tokens';

export interface ExerciseDemoProps {
  movement: string;
}

const AnimatedG = Animated.createAnimatedComponent(G);
const AnimatedEllipse = Animated.createAnimatedComponent(Ellipse);

const MOVEMENT_LABELS: Readonly<Record<string, string>> = Object.freeze({
  press_horizontal: 'Empurrar horizontal',
  press_incline: 'Empurrar inclinado',
  press_vertical: 'Empurrar vertical',
  fly: 'Abertura / Crucifixo',
  dip: 'Mergulho em paralelas',
  pulldown: 'Puxar vertical',
  row_horizontal: 'Puxar horizontal',
  face_pull: 'Puxada alta com rotação externa',
  shrug: 'Elevação escapular',
  lateral_raise: 'Abdução lateral de ombros',
  curl: 'Flexão de cotovelo',
  triceps_ext: 'Extensão de cotovelo',
  squat: 'Padrão agachamento',
  leg_press: 'Empurrar pernas (45°)',
  lunge: 'Agachamento unilateral / Afundo',
  hip_hinge: 'Dobradiça de quadril',
  hip_thrust: 'Extensão de quadril',
  leg_extension: 'Extensão de joelhos / Isolamento de pernas',
  leg_curl: 'Flexão de joelhos',
  calf_raise: 'Flexão plantar (Panturrilha)',
  core_flexion: 'Flexão de tronco / Core',
  plank: 'Estabilização isométrica (Prancha)',
  cardio: 'Condicionamento / Cardio',
  generic: 'Execução controlada'
});

const C = {
  floor: colors.borderStrong,
  equip: '#3a3a42',
  equipStroke: '#52525b',
  body: '#a1a1aa',
  bodyThick: '#d4d4d8',
  accent: '#f4f4f5',
  bar: '#e4e4e7',
  plate: '#d4d4d8',
  arrow: '#71717a'
} as const;

export function ExerciseDemo({ movement }: ExerciseDemoProps): React.JSX.Element {
  const movementId = MOVEMENT_LABELS[movement] ? movement : 'generic';
  const label = MOVEMENT_LABELS[movementId];
  const [paused, setPaused] = useState(false);
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted && enabled) setPaused(true);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (paused) {
      progress.stopAnimation();
      return;
    }
    progress.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(progress, {
          toValue: 1,
          duration: 1150,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false
        }),
        Animated.timing(progress, {
          toValue: 0,
          duration: 1150,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false
        })
      ])
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [paused, movementId, progress]);

  const upDownY = progress.interpolate({ inputRange: [0, 1], outputRange: [0, 16] });
  const pulldownY = progress.interpolate({ inputRange: [0, 1], outputRange: [0, 22] });
  const pullX = progress.interpolate({ inputRange: [0, 1], outputRange: [0, 18] });
  const shrugY = progress.interpolate({ inputRange: [0, 1], outputRange: [0, -8] });
  const squatY = progress.interpolate({ inputRange: [0, 1], outputRange: [0, 14] });
  const thrustY = progress.interpolate({ inputRange: [0, 1], outputRange: [10, -6] });
  const calfY = progress.interpolate({ inputRange: [0, 1], outputRange: [0, -9] });
  const cardioY = progress.interpolate({ inputRange: [0, 1], outputRange: [0, -6] });
  const legPressX = progress.interpolate({ inputRange: [0, 1], outputRange: [-10, 8] });
  const legPressY = progress.interpolate({ inputRange: [0, 1], outputRange: [8, -8] });

  const flyLeftX = progress.interpolate({ inputRange: [0, 1], outputRange: [0, 20] });
  const flyRightX = progress.interpolate({ inputRange: [0, 1], outputRange: [0, -20] });
  const raiseLeftRot = progress.interpolate({ inputRange: [0, 1], outputRange: [0, 56] });
  const raiseRightRot = progress.interpolate({ inputRange: [0, 1], outputRange: [0, -56] });
  const curlRot = progress.interpolate({ inputRange: [0, 1], outputRange: [18, -72] });
  const tricepsRot = progress.interpolate({ inputRange: [0, 1], outputRange: [-16, 62] });
  const hingeRot = progress.interpolate({ inputRange: [0, 1], outputRange: [0, -48] });
  const legExtRot = progress.interpolate({ inputRange: [0, 1], outputRange: [0, -76] });
  const legCurlRot = progress.interpolate({ inputRange: [0, 1], outputRange: [0, -86] });
  const crunchRot = progress.interpolate({ inputRange: [0, 1], outputRange: [0, 32] });
  const pulseOpacity = progress.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.95] });

  const renderScene = (): React.JSX.Element => {
    switch (movementId) {
      case 'press_horizontal':
        return (
          <>
            <Line x1={26} y1={114} x2={194} y2={114} stroke={C.floor} strokeWidth={2} strokeLinecap="round" />
            <Rect x={48} y={88} width={118} height={8} rx={3} fill={C.equip} />
            <Line x1={60} y1={96} x2={60} y2={114} stroke={C.equipStroke} strokeWidth={3} strokeLinecap="round" />
            <Line x1={154} y1={96} x2={154} y2={114} stroke={C.equipStroke} strokeWidth={3} strokeLinecap="round" />
            <Circle cx={64} cy={78} r={9} fill={C.body} />
            <Line x1={74} y1={84} x2={136} y2={84} stroke={C.bodyThick} strokeWidth={7} strokeLinecap="round" />
            <Line x1={136} y1={84} x2={162} y2={88} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <Line x1={162} y1={88} x2={166} y2={113} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <AnimatedG y={upDownY}>
              <Line x1={94} y1={82} x2={94} y2={48} stroke={C.accent} strokeWidth={5} strokeLinecap="round" />
              <Line x1={66} y1={46} x2={124} y2={46} stroke={C.bar} strokeWidth={4} strokeLinecap="round" />
              <Rect x={62} y={37} width={6} height={18} rx={2} fill={C.plate} />
              <Rect x={122} y={37} width={6} height={18} rx={2} fill={C.plate} />
            </AnimatedG>
            <Path d="M142 54 L142 36 M137 41 L142 35 L147 41" stroke={C.arrow} strokeWidth={2} strokeLinecap="round" fill="none" />
          </>
        );

      case 'press_incline':
        return (
          <>
            <Line x1={26} y1={118} x2={194} y2={118} stroke={C.floor} strokeWidth={2} strokeLinecap="round" />
            <Line x1={58} y1={68} x2={118} y2={96} stroke={C.equip} strokeWidth={7} strokeLinecap="round" />
            <Line x1={118} y1={96} x2={152} y2={96} stroke={C.equip} strokeWidth={7} strokeLinecap="round" />
            <Line x1={78} y1={80} x2={78} y2={118} stroke={C.equipStroke} strokeWidth={3} strokeLinecap="round" />
            <Line x1={142} y1={96} x2={142} y2={118} stroke={C.equipStroke} strokeWidth={3} strokeLinecap="round" />
            <Circle cx={68} cy={56} r={9} fill={C.body} />
            <Line x1={76} y1={64} x2={120} y2={90} stroke={C.bodyThick} strokeWidth={7} strokeLinecap="round" />
            <Line x1={120} y1={90} x2={152} y2={92} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <Line x1={152} y1={92} x2={156} y2={117} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <AnimatedG y={upDownY}>
              <Line x1={92} y1={72} x2={98} y2={38} stroke={C.accent} strokeWidth={5} strokeLinecap="round" />
              <Rect x={84} y={32} width={28} height={8} rx={3} fill={C.plate} />
            </AnimatedG>
            <Path d="M134 50 L134 32 M129 37 L134 31 L139 37" stroke={C.arrow} strokeWidth={2} strokeLinecap="round" fill="none" />
          </>
        );

      case 'press_vertical':
        return (
          <>
            <Line x1={26} y1={120} x2={194} y2={120} stroke={C.floor} strokeWidth={2} strokeLinecap="round" />
            <Circle cx={110} cy={40} r={9} fill={C.body} />
            <Line x1={110} y1={50} x2={110} y2={86} stroke={C.bodyThick} strokeWidth={7} strokeLinecap="round" />
            <Line x1={110} y1={86} x2={98} y2={119} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <Line x1={110} y1={86} x2={122} y2={119} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <AnimatedG y={upDownY}>
              <Line x1={92} y1={56} x2={88} y2={24} stroke={C.accent} strokeWidth={5} strokeLinecap="round" />
              <Line x1={128} y1={56} x2={132} y2={24} stroke={C.accent} strokeWidth={5} strokeLinecap="round" />
              <Line x1={68} y1={24} x2={152} y2={24} stroke={C.bar} strokeWidth={4} strokeLinecap="round" />
              <Rect x={64} y={16} width={6} height={16} rx={2} fill={C.plate} />
              <Rect x={150} y={16} width={6} height={16} rx={2} fill={C.plate} />
            </AnimatedG>
            <Path d="M168 46 L168 24 M163 29 L168 23 L173 29" stroke={C.arrow} strokeWidth={2} strokeLinecap="round" fill="none" />
          </>
        );

      case 'fly':
        return (
          <>
            <Line x1={26} y1={120} x2={194} y2={120} stroke={C.floor} strokeWidth={2} strokeLinecap="round" />
            <Line x1={38} y1={20} x2={38} y2={120} stroke={C.equipStroke} strokeWidth={3} strokeLinecap="round" />
            <Line x1={182} y1={20} x2={182} y2={120} stroke={C.equipStroke} strokeWidth={3} strokeLinecap="round" />
            <Circle cx={110} cy={36} r={9} fill={C.body} />
            <Line x1={110} y1={46} x2={110} y2={86} stroke={C.bodyThick} strokeWidth={7} strokeLinecap="round" />
            <Line x1={110} y1={86} x2={100} y2={119} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <Line x1={110} y1={86} x2={120} y2={119} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <AnimatedG x={flyLeftX}>
              <Path d="M102 54 Q80 56 64 62" stroke={C.accent} strokeWidth={5} strokeLinecap="round" fill="none" />
              <Circle cx={62} cy={62} r={4} fill={C.plate} />
            </AnimatedG>
            <AnimatedG x={flyRightX}>
              <Path d="M118 54 Q140 56 156 62" stroke={C.accent} strokeWidth={5} strokeLinecap="round" fill="none" />
              <Circle cx={158} cy={62} r={4} fill={C.plate} />
            </AnimatedG>
          </>
        );

      case 'dip':
        return (
          <>
            <Line x1={26} y1={122} x2={194} y2={122} stroke={C.floor} strokeWidth={2} strokeLinecap="round" />
            <Line x1={72} y1={54} x2={148} y2={54} stroke={C.equip} strokeWidth={7} strokeLinecap="round" />
            <Line x1={78} y1={54} x2={78} y2={122} stroke={C.equipStroke} strokeWidth={3} strokeLinecap="round" />
            <Line x1={142} y1={54} x2={142} y2={122} stroke={C.equipStroke} strokeWidth={3} strokeLinecap="round" />
            <AnimatedG y={upDownY}>
              <Circle cx={110} cy={34} r={9} fill={C.body} />
              <Line x1={110} y1={44} x2={110} y2={82} stroke={C.bodyThick} strokeWidth={7} strokeLinecap="round" />
              <Line x1={94} y1={50} x2={90} y2={66} stroke={C.accent} strokeWidth={5} strokeLinecap="round" />
              <Line x1={126} y1={50} x2={130} y2={66} stroke={C.accent} strokeWidth={5} strokeLinecap="round" />
              <Path d="M110 82 L106 102 L114 106" stroke={C.body} strokeWidth={5} strokeLinecap="round" fill="none" />
            </AnimatedG>
          </>
        );

      case 'pulldown':
        return (
          <>
            <Line x1={26} y1={122} x2={194} y2={122} stroke={C.floor} strokeWidth={2} strokeLinecap="round" />
            <Line x1={56} y1={14} x2={164} y2={14} stroke={C.equip} strokeWidth={7} strokeLinecap="round" />
            <Line x1={110} y1={14} x2={110} y2={34} stroke={C.equipStroke} strokeWidth={2.5} strokeDasharray="3 3" />
            <Rect x={90} y={96} width={40} height={7} rx={3} fill={C.equip} />
            <Circle cx={110} cy={52} r={9} fill={C.body} />
            <Line x1={110} y1={62} x2={110} y2={95} stroke={C.bodyThick} strokeWidth={7} strokeLinecap="round" />
            <Line x1={100} y1={98} x2={94} y2={121} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <Line x1={120} y1={98} x2={126} y2={121} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <AnimatedG y={pulldownY}>
              <Line x1={76} y1={30} x2={144} y2={30} stroke={C.bar} strokeWidth={4} strokeLinecap="round" />
              <Line x1={84} y1={30} x2={98} y2={64} stroke={C.accent} strokeWidth={5} strokeLinecap="round" />
              <Line x1={136} y1={30} x2={122} y2={64} stroke={C.accent} strokeWidth={5} strokeLinecap="round" />
            </AnimatedG>
            <Path d="M168 30 L168 54 M163 49 L168 55 L173 49" stroke={C.arrow} strokeWidth={2} strokeLinecap="round" fill="none" />
          </>
        );

      case 'row_horizontal':
        return (
          <>
            <Line x1={26} y1={120} x2={194} y2={120} stroke={C.floor} strokeWidth={2} strokeLinecap="round" />
            <Circle cx={72} cy={48} r={9} fill={C.body} />
            <Line x1={80} y1={54} x2={132} y2={76} stroke={C.bodyThick} strokeWidth={7} strokeLinecap="round" />
            <Line x1={132} y1={76} x2={124} y2={119} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <Line x1={132} y1={76} x2={144} y2={119} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <AnimatedG y={upDownY}>
              <Line x1={94} y1={62} x2={90} y2={96} stroke={C.accent} strokeWidth={5} strokeLinecap="round" />
              <Circle cx={90} cy={98} r={8} fill={C.plate} />
            </AnimatedG>
            <Path d="M56 96 L56 72 M51 77 L56 71 L61 77" stroke={C.arrow} strokeWidth={2} strokeLinecap="round" fill="none" />
          </>
        );

      case 'face_pull':
        return (
          <>
            <Line x1={26} y1={120} x2={194} y2={120} stroke={C.floor} strokeWidth={2} strokeLinecap="round" />
            <Line x1={42} y1={18} x2={42} y2={120} stroke={C.equip} strokeWidth={7} strokeLinecap="round" />
            <Circle cx={46} cy={42} r={4} fill={C.equipStroke} />
            <Circle cx={144} cy={40} r={9} fill={C.body} />
            <Line x1={144} y1={50} x2={144} y2={86} stroke={C.bodyThick} strokeWidth={7} strokeLinecap="round" />
            <Line x1={144} y1={86} x2={134} y2={119} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <Line x1={144} y1={86} x2={156} y2={119} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <AnimatedG x={pullX}>
              <Line x1={48} y1={42} x2={114} y2={42} stroke={C.equipStroke} strokeWidth={2.5} strokeDasharray="3 3" />
              <Line x1={140} y1={54} x2={114} y2={42} stroke={C.accent} strokeWidth={5} strokeLinecap="round" />
              <Circle cx={114} cy={42} r={4.5} fill={C.plate} />
            </AnimatedG>
            <Path d="M74 62 L98 62 M93 57 L99 62 L93 67" stroke={C.arrow} strokeWidth={2} strokeLinecap="round" fill="none" />
          </>
        );

      case 'shrug':
        return (
          <>
            <Line x1={26} y1={120} x2={194} y2={120} stroke={C.floor} strokeWidth={2} strokeLinecap="round" />
            <Circle cx={110} cy={36} r={9} fill={C.body} />
            <Line x1={110} y1={46} x2={110} y2={86} stroke={C.bodyThick} strokeWidth={7} strokeLinecap="round" />
            <Line x1={110} y1={86} x2={100} y2={119} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <Line x1={110} y1={86} x2={120} y2={119} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <AnimatedG y={shrugY}>
              <Line x1={94} y1={52} x2={126} y2={52} stroke={C.accent} strokeWidth={5} strokeLinecap="round" />
              <Line x1={94} y1={52} x2={90} y2={92} stroke={C.accent} strokeWidth={5} strokeLinecap="round" />
              <Line x1={126} y1={52} x2={130} y2={92} stroke={C.accent} strokeWidth={5} strokeLinecap="round" />
              <Rect x={83} y={90} width={14} height={7} rx={2} fill={C.plate} />
              <Rect x={123} y={90} width={14} height={7} rx={2} fill={C.plate} />
            </AnimatedG>
          </>
        );

      case 'lateral_raise':
        return (
          <>
            <Line x1={26} y1={120} x2={194} y2={120} stroke={C.floor} strokeWidth={2} strokeLinecap="round" />
            <Circle cx={110} cy={36} r={9} fill={C.body} />
            <Line x1={110} y1={46} x2={110} y2={86} stroke={C.bodyThick} strokeWidth={7} strokeLinecap="round" />
            <Line x1={110} y1={86} x2={100} y2={119} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <Line x1={110} y1={86} x2={120} y2={119} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <AnimatedG originX={102} originY={52} rotation={raiseLeftRot}>
              <Line x1={102} y1={52} x2={76} y2={76} stroke={C.accent} strokeWidth={5} strokeLinecap="round" />
              <Circle cx={74} cy={78} r={5} fill={C.plate} />
            </AnimatedG>
            <AnimatedG originX={118} originY={52} rotation={raiseRightRot}>
              <Line x1={118} y1={52} x2={144} y2={76} stroke={C.accent} strokeWidth={5} strokeLinecap="round" />
              <Circle cx={146} cy={78} r={5} fill={C.plate} />
            </AnimatedG>
          </>
        );

      case 'curl':
        return (
          <>
            <Line x1={26} y1={120} x2={194} y2={120} stroke={C.floor} strokeWidth={2} strokeLinecap="round" />
            <Circle cx={104} cy={34} r={9} fill={C.body} />
            <Line x1={104} y1={44} x2={104} y2={86} stroke={C.bodyThick} strokeWidth={7} strokeLinecap="round" />
            <Line x1={104} y1={86} x2={96} y2={119} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <Line x1={104} y1={86} x2={114} y2={119} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <Line x1={104} y1={50} x2={106} y2={76} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <AnimatedG originX={106} originY={76} rotation={curlRot}>
              <Line x1={106} y1={76} x2={132} y2={82} stroke={C.accent} strokeWidth={5} strokeLinecap="round" />
              <Circle cx={135} cy={83} r={6} fill={C.plate} />
            </AnimatedG>
          </>
        );

      case 'triceps_ext':
        return (
          <>
            <Line x1={26} y1={120} x2={194} y2={120} stroke={C.floor} strokeWidth={2} strokeLinecap="round" />
            <Line x1={156} y1={16} x2={156} y2={120} stroke={C.equipStroke} strokeWidth={3} strokeLinecap="round" />
            <Line x1={126} y1={16} x2={156} y2={16} stroke={C.equip} strokeWidth={7} strokeLinecap="round" />
            <Circle cx={98} cy={36} r={9} fill={C.body} />
            <Line x1={98} y1={46} x2={98} y2={86} stroke={C.bodyThick} strokeWidth={7} strokeLinecap="round" />
            <Line x1={98} y1={86} x2={90} y2={119} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <Line x1={98} y1={86} x2={108} y2={119} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <Line x1={98} y1={52} x2={104} y2={74} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <AnimatedG originX={104} originY={74} rotation={tricepsRot}>
              <Line x1={104} y1={74} x2={132} y2={72} stroke={C.accent} strokeWidth={5} strokeLinecap="round" />
              <Circle cx={134} cy={72} r={5} fill={C.plate} />
            </AnimatedG>
          </>
        );

      case 'squat':
        return (
          <>
            <Line x1={26} y1={120} x2={194} y2={120} stroke={C.floor} strokeWidth={2} strokeLinecap="round" />
            <Line x1={94} y1={118} x2={112} y2={118} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <AnimatedG y={squatY}>
              <Circle cx={110} cy={34} r={9} fill={C.body} />
              <Line x1={94} y1={44} x2={126} y2={44} stroke={C.bar} strokeWidth={4} strokeLinecap="round" />
              <Circle cx={92} cy={44} r={6} fill={C.plate} />
              <Circle cx={128} cy={44} r={6} fill={C.plate} />
              <Line x1={110} y1={44} x2={104} y2={78} stroke={C.bodyThick} strokeWidth={7} strokeLinecap="round" />
              <Path d="M104 78 L122 96 L104 117" stroke={C.accent} strokeWidth={5} strokeLinecap="round" fill="none" />
            </AnimatedG>
            <Path d="M156 50 L156 76 M151 71 L156 77 L161 71" stroke={C.arrow} strokeWidth={2} strokeLinecap="round" fill="none" />
          </>
        );

      case 'leg_press':
        return (
          <>
            <Line x1={26} y1={120} x2={194} y2={120} stroke={C.floor} strokeWidth={2} strokeLinecap="round" />
            <Line x1={48} y1={74} x2={90} y2={104} stroke={C.equip} strokeWidth={7} strokeLinecap="round" />
            <Line x1={90} y1={104} x2={112} y2={104} stroke={C.equip} strokeWidth={7} strokeLinecap="round" />
            <Circle cx={58} cy={64} r={8.5} fill={C.body} />
            <Line x1={65} y1={72} x2={96} y2={96} stroke={C.bodyThick} strokeWidth={7} strokeLinecap="round" />
            <AnimatedG x={legPressX} y={legPressY}>
              <Line x1={96} y1={96} x2={146} y2={54} stroke={C.accent} strokeWidth={5} strokeLinecap="round" />
              <Line x1={138} y1={36} x2={164} y2={66} stroke={C.bar} strokeWidth={4} strokeLinecap="round" />
              <Circle cx={158} cy={46} r={7} fill={C.plate} />
            </AnimatedG>
          </>
        );

      case 'lunge':
        return (
          <>
            <Line x1={26} y1={120} x2={194} y2={120} stroke={C.floor} strokeWidth={2} strokeLinecap="round" />
            <AnimatedG y={squatY}>
              <Circle cx={110} cy={36} r={9} fill={C.body} />
              <Line x1={110} y1={46} x2={110} y2={80} stroke={C.bodyThick} strokeWidth={7} strokeLinecap="round" />
              <Path d="M110 80 L136 92 L136 118" stroke={C.accent} strokeWidth={5} strokeLinecap="round" fill="none" />
              <Path d="M110 80 L90 104 L74 114" stroke={C.body} strokeWidth={5} strokeLinecap="round" fill="none" />
              <Circle cx={102} cy={84} r={5} fill={C.plate} />
              <Circle cx={118} cy={84} r={5} fill={C.plate} />
            </AnimatedG>
          </>
        );

      case 'hip_hinge':
        return (
          <>
            <Line x1={26} y1={120} x2={194} y2={120} stroke={C.floor} strokeWidth={2} strokeLinecap="round" />
            <Line x1={116} y1={80} x2={112} y2={119} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <Line x1={120} y1={80} x2={124} y2={119} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <AnimatedG originX={118} originY={80} rotation={hingeRot}>
              <Line x1={118} y1={80} x2={94} y2={44} stroke={C.bodyThick} strokeWidth={7} strokeLinecap="round" />
              <Circle cx={88} cy={36} r={9} fill={C.body} />
              <Line x1={98} y1={50} x2={94} y2={96} stroke={C.accent} strokeWidth={5} strokeLinecap="round" />
              <Circle cx={94} cy={100} r={8} fill={C.plate} />
            </AnimatedG>
          </>
        );

      case 'hip_thrust':
        return (
          <>
            <Line x1={26} y1={118} x2={194} y2={118} stroke={C.floor} strokeWidth={2} strokeLinecap="round" />
            <Rect x={38} y={76} width={34} height={42} rx={4} fill={C.equip} />
            <Line x1={146} y1={86} x2={152} y2={117} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <AnimatedG y={thrustY}>
              <Circle cx={62} cy={64} r={8.5} fill={C.body} />
              <Line x1={70} y1={74} x2={112} y2={82} stroke={C.bodyThick} strokeWidth={7} strokeLinecap="round" />
              <Line x1={112} y1={82} x2={146} y2={84} stroke={C.accent} strokeWidth={5} strokeLinecap="round" />
              <Circle cx={112} cy={74} r={8} fill={C.plate} />
            </AnimatedG>
            <Path d="M112 52 L112 34 M107 39 L112 33 L117 39" stroke={C.arrow} strokeWidth={2} strokeLinecap="round" fill="none" />
          </>
        );

      case 'leg_extension':
        return (
          <>
            <Line x1={26} y1={120} x2={194} y2={120} stroke={C.floor} strokeWidth={2} strokeLinecap="round" />
            <Rect x={56} y={78} width={52} height={8} rx={3} fill={C.equip} />
            <Rect x={54} y={42} width={8} height={40} rx={3} fill={C.equip} />
            <Circle cx={72} cy={38} r={8.5} fill={C.body} />
            <Line x1={72} y1={48} x2={74} y2={76} stroke={C.bodyThick} strokeWidth={7} strokeLinecap="round" />
            <Line x1={74} y1={76} x2={108} y2={76} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <AnimatedG originX={108} originY={76} rotation={legExtRot}>
              <Line x1={108} y1={76} x2={112} y2={112} stroke={C.accent} strokeWidth={5} strokeLinecap="round" />
              <Circle cx={114} cy={108} r={5} fill={C.plate} />
            </AnimatedG>
          </>
        );

      case 'leg_curl':
        return (
          <>
            <Line x1={26} y1={120} x2={194} y2={120} stroke={C.floor} strokeWidth={2} strokeLinecap="round" />
            <Rect x={44} y={84} width={112} height={8} rx={3} fill={C.equip} />
            <Circle cx={56} cy={72} r={8.5} fill={C.body} />
            <Line x1={65} y1={78} x2={114} y2={78} stroke={C.bodyThick} strokeWidth={7} strokeLinecap="round" />
            <Line x1={114} y1={78} x2={146} y2={80} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
            <AnimatedG originX={146} originY={80} rotation={legCurlRot}>
              <Line x1={146} y1={80} x2={180} y2={82} stroke={C.accent} strokeWidth={5} strokeLinecap="round" />
              <Circle cx={176} cy={77} r={5} fill={C.plate} />
            </AnimatedG>
          </>
        );

      case 'calf_raise':
        return (
          <>
            <Line x1={26} y1={120} x2={194} y2={120} stroke={C.floor} strokeWidth={2} strokeLinecap="round" />
            <Rect x={88} y={106} width={46} height={14} rx={2} fill={C.equip} />
            <AnimatedG y={calfY}>
              <Circle cx={110} cy={26} r={8.5} fill={C.body} />
              <Line x1={110} y1={36} x2={110} y2={72} stroke={C.bodyThick} strokeWidth={7} strokeLinecap="round" />
              <Line x1={110} y1={72} x2={110} y2={104} stroke={C.accent} strokeWidth={5} strokeLinecap="round" />
              <Line x1={98} y1={106} x2={118} y2={104} stroke={C.bar} strokeWidth={4} strokeLinecap="round" />
            </AnimatedG>
            <Path d="M150 96 L150 74 M145 79 L150 73 L155 79" stroke={C.arrow} strokeWidth={2} strokeLinecap="round" fill="none" />
          </>
        );

      case 'core_flexion':
        return (
          <>
            <Line x1={26} y1={114} x2={194} y2={114} stroke={C.floor} strokeWidth={2} strokeLinecap="round" />
            <Path d="M114 106 L138 80 L158 112" stroke={C.body} strokeWidth={5} strokeLinecap="round" fill="none" />
            <AnimatedG originX={114} originY={106} rotation={crunchRot}>
              <Line x1={114} y1={106} x2={72} y2={96} stroke={C.accent} strokeWidth={5} strokeLinecap="round" />
              <Circle cx={62} cy={92} r={8.5} fill={C.body} />
            </AnimatedG>
          </>
        );

      case 'plank':
        return (
          <>
            <Line x1={26} y1={112} x2={194} y2={112} stroke={C.floor} strokeWidth={2} strokeLinecap="round" />
            <Circle cx={54} cy={74} r={8.5} fill={C.body} />
            <Path d="M62 80 L64 108 L80 108" stroke={C.body} strokeWidth={5} strokeLinecap="round" fill="none" />
            <Line x1={64} y1={80} x2={162} y2={106} stroke={C.bodyThick} strokeWidth={7} strokeLinecap="round" />
            <AnimatedEllipse
              cx={104}
              cy={91}
              rx={18}
              ry={6}
              transform="rotate(15 104 91)"
              fill={C.accent}
              opacity={pulseOpacity}
            />
            <Line x1={162} y1={106} x2={162} y2={112} stroke={C.body} strokeWidth={5} strokeLinecap="round" />
          </>
        );

      case 'cardio':
        return (
          <>
            <Line x1={26} y1={118} x2={194} y2={118} stroke={C.floor} strokeWidth={2} strokeLinecap="round" />
            <AnimatedG y={cardioY}>
              <Circle cx={114} cy={34} r={8.5} fill={C.body} />
              <Line x1={112} y1={44} x2={104} y2={76} stroke={C.bodyThick} strokeWidth={7} strokeLinecap="round" />
              <Path d="M108 52 L130 62" stroke={C.body} strokeWidth={5} strokeLinecap="round" />
              <Path d="M108 52 L88 64" stroke={C.body} strokeWidth={5} strokeLinecap="round" />
              <Path d="M104 76 L126 94 L118 115" stroke={C.accent} strokeWidth={5} strokeLinecap="round" fill="none" />
              <Path d="M104 76 L86 96 L74 108" stroke={C.body} strokeWidth={5} strokeLinecap="round" fill="none" />
            </AnimatedG>
            <Path d="M36 52 L54 52 L60 38 L66 64 L72 52 L84 52" stroke={C.accent} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </>
        );

      default:
        return (
          <>
            <Line x1={26} y1={116} x2={194} y2={116} stroke={C.floor} strokeWidth={2} strokeLinecap="round" />
            <AnimatedG y={upDownY}>
              <Line x1={72} y1={70} x2={148} y2={70} stroke={C.bar} strokeWidth={4} strokeLinecap="round" />
              <Rect x={64} y={54} width={10} height={32} rx={3} fill={C.plate} />
              <Rect x={146} y={54} width={10} height={32} rx={3} fill={C.plate} />
              <Rect x={54} y={60} width={8} height={20} rx={2} fill={C.equip} />
              <Rect x={158} y={60} width={8} height={20} rx={2} fill={C.equip} />
            </AnimatedG>
          </>
        );
    }
  };

  return (
    <View style={styles.box}>
      <View style={styles.topRow}>
        <Badge label={label} variant="default" style={styles.badge} />
        <Button
          title={paused ? 'Reproduzir' : 'Pausar'}
          variant="ghost"
          size="sm"
          onPress={() => setPaused((p) => !p)}
          accessibilityLabel={paused ? 'Reproduzir animação' : 'Pausar animação'}
        />
      </View>
      <View style={styles.svgWrap}>
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 220 132"
          accessibilityLabel={`Demonstração animada: ${label}`}
        >
          {renderScene()}
        </Svg>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.xs
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  badge: {
    flexShrink: 1
  },
  svgWrap: {
    width: '100%',
    aspectRatio: 220 / 132
  }
});
