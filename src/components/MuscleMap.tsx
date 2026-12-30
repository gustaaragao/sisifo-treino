import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Ellipse,
  G,
  Line,
  Path,
  Rect,
  Text as SvgText
} from 'react-native-svg';

import { colors, HEAT_COLORS, radius, spacing } from '@/theme/tokens';
import { getMuscleLabel } from '@/utils/catalog-query';
import { formatNumber } from '@/utils/format';

export interface MuscleMapProps {
  primary?: string;
  secondary?: readonly string[];
  heatmapScores?: Record<string, number>;
  selectedMuscle?: string;
  unitLabel?: string;
  onSelectMuscle?: (muscleId: string) => void;
}

const FULL_BODY_REGIONS = ['chest', 'shoulders', 'lats', 'quadriceps', 'glutes', 'abdominals'];
const CARDIO_REGIONS = ['quadriceps', 'hamstrings', 'glutes', 'calves'];

const BODY_BASE_FILL = '#18181b';
const BODY_BASE_STROKE = '#2c2c31';
const REGION_IDLE_FILL = '#202026';
const REGION_IDLE_STROKE = '#33333c';
const PRIMARY_FILL = '#f4f4f5';
const PRIMARY_STROKE = '#ffffff';
const SECONDARY_FILL = '#767682';
const SECONDARY_STROKE = '#a1a1aa';

interface RegionStyle {
  fill: string;
  stroke: string;
  strokeWidth: number;
}

export function MuscleMap({
  primary = '',
  secondary = [],
  heatmapScores,
  selectedMuscle = '',
  unitLabel = 'séries',
  onSelectMuscle
}: MuscleMapProps): React.JSX.Element {
  const isHeatmap = Boolean(heatmapScores);
  const filteredSecondary = useMemo(
    () => secondary.filter((m) => Boolean(m) && m !== primary),
    [secondary, primary]
  );

  const maxHeat = useMemo(() => {
    if (!heatmapScores) return 1;
    const values = Object.values(heatmapScores).map((v) => Number(v) || 0);
    return Math.max(1, ...values);
  }, [heatmapScores]);

  const getRegionStyle = (muscleId: string): RegionStyle => {
    if (isHeatmap && heatmapScores) {
      const score = Number(heatmapScores[muscleId]) || 0;
      let tier: 0 | 1 | 2 | 3 | 4 = 0;
      if (score > 0) {
        const ratio = score / maxHeat;
        if (ratio >= 0.78) tier = 4;
        else if (ratio >= 0.5) tier = 3;
        else if (ratio >= 0.25) tier = 2;
        else tier = 1;
      }
      const heat = HEAT_COLORS[tier];
      const isSelected = selectedMuscle === muscleId;
      return {
        fill: heat.fill,
        stroke: isSelected ? '#ffffff' : heat.stroke,
        strokeWidth: isSelected ? 1.8 : 0.9
      };
    }

    if (!primary && !filteredSecondary.length) {
      return { fill: REGION_IDLE_FILL, stroke: REGION_IDLE_STROKE, strokeWidth: 0.9 };
    }
    if (primary === muscleId || (primary === 'full_body' && FULL_BODY_REGIONS.includes(muscleId))) {
      return { fill: PRIMARY_FILL, stroke: PRIMARY_STROKE, strokeWidth: 1.1 };
    }
    if (
      (primary === 'cardio' && CARDIO_REGIONS.includes(muscleId))
      || filteredSecondary.includes(muscleId)
    ) {
      return { fill: SECONDARY_FILL, stroke: SECONDARY_STROKE, strokeWidth: 1 };
    }
    return { fill: REGION_IDLE_FILL, stroke: REGION_IDLE_STROKE, strokeWidth: 0.9 };
  };

  const regionProps = (muscleId: string) => {
    const st = getRegionStyle(muscleId);
    const pressable = isHeatmap && typeof onSelectMuscle === 'function';
    return {
      fill: st.fill,
      stroke: st.stroke,
      strokeWidth: st.strokeWidth,
      onPress: pressable ? () => onSelectMuscle(muscleId) : undefined
    };
  };

  const isCardio = !isHeatmap && (primary === 'cardio' || filteredSecondary.includes('cardio'));
  const primaryLabel = getMuscleLabel(primary);
  const secondaryLabels = filteredSecondary.map(getMuscleLabel).filter(Boolean);

  const accessibilityLabel = isHeatmap
    ? 'Mapa de calor muscular por volume de treino'
    : [
        primaryLabel ? `Músculo primário: ${primaryLabel}` : '',
        secondaryLabels.length ? `Secundários: ${secondaryLabels.join(', ')}` : ''
      ].filter(Boolean).join('. ') || 'Mapa muscular';

  return (
    <View style={styles.wrap} accessibilityLabel={accessibilityLabel}>
      <View style={styles.svgContainer}>
        <Svg width="100%" height="100%" viewBox="0 0 280 232">
          {/* ===== VISTA FRONTAL ===== */}
          <G transform="translate(0, 6)">
            <SvgText
              x={68}
              y={10}
              textAnchor="middle"
              fill={colors.textSubtle}
              fontSize={9}
              fontWeight="700"
              letterSpacing={1.2}
            >
              FRENTE
            </SvgText>
            <Ellipse cx={68} cy={30} rx={10} ry={12} fill={BODY_BASE_FILL} stroke={BODY_BASE_STROKE} strokeWidth={1} />
            <Rect x={63} y={40} width={10} height={8} rx={3} fill={BODY_BASE_FILL} stroke={BODY_BASE_STROKE} strokeWidth={1} />
            <Path d="M46 52 L90 52 L85 110 L51 110 Z" fill={BODY_BASE_FILL} stroke={BODY_BASE_STROKE} strokeWidth={1} />
            <Path d="M56 46 L63 45 L63 53 L47 54 Z M80 46 L73 45 L73 53 L89 54 Z" {...regionProps('traps')} />
            <Ellipse cx={44} cy={60} rx={8} ry={10} {...regionProps('shoulders')} />
            <Ellipse cx={92} cy={60} rx={8} ry={10} {...regionProps('shoulders')} />
            <Path d="M50 55 Q58 53 67 56 L67 74 Q57 76 49 69 Z" {...regionProps('chest')} />
            <Path d="M86 55 Q78 53 69 56 L69 74 Q79 76 87 69 Z" {...regionProps('chest')} />
            {isCardio ? (
              <Path
                d="M72 60 c-2-3-6-1-6 2 0 3 6 7 6 7s6-4 6-7c0-3-4-5-6-2z"
                fill={colors.danger}
                stroke={colors.dangerText}
                strokeWidth={0.6}
              />
            ) : null}
            <Ellipse cx={40} cy={80} rx={5.5} ry={13} transform="rotate(8 40 80)" {...regionProps('biceps')} />
            <Ellipse cx={96} cy={80} rx={5.5} ry={13} transform="rotate(-8 96 80)" {...regionProps('biceps')} />
            <Ellipse cx={35} cy={105} rx={4.5} ry={14} transform="rotate(8 35 105)" {...regionProps('forearms')} />
            <Ellipse cx={101} cy={105} rx={4.5} ry={14} transform="rotate(-8 101 105)" {...regionProps('forearms')} />
            <Circle cx={32} cy={122} r={4} fill={BODY_BASE_FILL} stroke={BODY_BASE_STROKE} strokeWidth={1} />
            <Circle cx={104} cy={122} r={4} fill={BODY_BASE_FILL} stroke={BODY_BASE_STROKE} strokeWidth={1} />
            <Rect x={59} y={76} width={18} height={33} rx={5} {...regionProps('abdominals')} />
            <Path d="M51 74 L58 76 L58 107 L52 104 Z M85 74 L78 76 L78 107 L84 104 Z" {...regionProps('abdominals')} />
            <Path d="M49 109 L55 111 L53 128 L47 124 Z M87 109 L81 111 L83 128 L89 124 Z" {...regionProps('abductors')} />
            <Path d="M62 114 L67 114 L65 148 L59 144 Z M74 114 L69 114 L71 148 L77 144 Z" {...regionProps('adductors')} />
            <Path d="M51 114 L61 114 L60 162 L49 160 Z" {...regionProps('quadriceps')} />
            <Path d="M85 114 L75 114 L76 162 L87 160 Z" {...regionProps('quadriceps')} />
            <Ellipse cx={55} cy={166} rx={5.5} ry={5} fill={BODY_BASE_FILL} stroke={BODY_BASE_STROKE} strokeWidth={1} />
            <Ellipse cx={81} cy={166} rx={5.5} ry={5} fill={BODY_BASE_FILL} stroke={BODY_BASE_STROKE} strokeWidth={1} />
            <Path d="M50 172 L60 172 L58 206 L51 206 Z" {...regionProps('calves')} />
            <Path d="M86 172 L76 172 L78 206 L85 206 Z" {...regionProps('calves')} />
            <Ellipse cx={53} cy={213} rx={7} ry={4} fill={BODY_BASE_FILL} stroke={BODY_BASE_STROKE} strokeWidth={1} />
            <Ellipse cx={83} cy={213} rx={7} ry={4} fill={BODY_BASE_FILL} stroke={BODY_BASE_STROKE} strokeWidth={1} />
          </G>

          <Line x1={140} y1={18} x2={140} y2={218} stroke={colors.border} strokeWidth={1} strokeDasharray="3 3" />

          {/* ===== VISTA POSTERIOR ===== */}
          <G transform="translate(144, 6)">
            <SvgText
              x={68}
              y={10}
              textAnchor="middle"
              fill={colors.textSubtle}
              fontSize={9}
              fontWeight="700"
              letterSpacing={1.2}
            >
              COSTAS
            </SvgText>
            <Ellipse cx={68} cy={30} rx={10} ry={12} fill={BODY_BASE_FILL} stroke={BODY_BASE_STROKE} strokeWidth={1} />
            <Rect x={63} y={40} width={10} height={8} rx={3} fill={BODY_BASE_FILL} stroke={BODY_BASE_STROKE} strokeWidth={1} />
            <Path d="M46 52 L90 52 L85 110 L51 110 Z" fill={BODY_BASE_FILL} stroke={BODY_BASE_STROKE} strokeWidth={1} />
            <Path d="M62 45 L74 45 L83 56 L68 72 L53 56 Z" {...regionProps('traps')} />
            <Ellipse cx={44} cy={60} rx={8} ry={10} {...regionProps('shoulders')} />
            <Ellipse cx={92} cy={60} rx={8} ry={10} {...regionProps('shoulders')} />
            <Path d="M55 60 L68 72 L81 60 L78 78 L58 78 Z" {...regionProps('upper_back')} />
            <Path d="M49 66 L58 72 L59 95 L52 93 Z" {...regionProps('lats')} />
            <Path d="M87 66 L78 72 L77 95 L84 93 Z" {...regionProps('lats')} />
            <Path d="M60 80 L76 80 L79 104 L57 104 Z" {...regionProps('lower_back')} />
            <Ellipse cx={40} cy={80} rx={5.5} ry={13} transform="rotate(8 40 80)" {...regionProps('triceps')} />
            <Ellipse cx={96} cy={80} rx={5.5} ry={13} transform="rotate(-8 96 80)" {...regionProps('triceps')} />
            <Ellipse cx={35} cy={105} rx={4.5} ry={14} transform="rotate(8 35 105)" {...regionProps('forearms')} />
            <Ellipse cx={101} cy={105} rx={4.5} ry={14} transform="rotate(-8 101 105)" {...regionProps('forearms')} />
            <Circle cx={32} cy={122} r={4} fill={BODY_BASE_FILL} stroke={BODY_BASE_STROKE} strokeWidth={1} />
            <Circle cx={104} cy={122} r={4} fill={BODY_BASE_FILL} stroke={BODY_BASE_STROKE} strokeWidth={1} />
            <Path d="M49 106 L55 107 L52 121 L47 118 Z M87 106 L81 107 L84 121 L89 118 Z" {...regionProps('abductors')} />
            <Path d="M53 106 Q60 104 67 108 L67 128 Q57 132 51 122 Z" {...regionProps('glutes')} />
            <Path d="M83 106 Q76 104 69 108 L69 128 Q79 132 85 122 Z" {...regionProps('glutes')} />
            <Path d="M51 127 L64 130 L61 163 L50 161 Z" {...regionProps('hamstrings')} />
            <Path d="M85 127 L72 130 L75 163 L86 161 Z" {...regionProps('hamstrings')} />
            <Ellipse cx={55} cy={166} rx={5.5} ry={4} fill={BODY_BASE_FILL} stroke={BODY_BASE_STROKE} strokeWidth={1} />
            <Ellipse cx={81} cy={166} rx={5.5} ry={4} fill={BODY_BASE_FILL} stroke={BODY_BASE_STROKE} strokeWidth={1} />
            <Path d="M49 171 Q55 169 61 171 Q62 186 58 206 L51 206 Q48 186 49 171 Z" {...regionProps('calves')} />
            <Path d="M87 171 Q81 169 75 171 Q74 186 78 206 L85 206 Q88 186 87 171 Z" {...regionProps('calves')} />
            <Ellipse cx={53} cy={213} rx={7} ry={4} fill={BODY_BASE_FILL} stroke={BODY_BASE_STROKE} strokeWidth={1} />
            <Ellipse cx={83} cy={213} rx={7} ry={4} fill={BODY_BASE_FILL} stroke={BODY_BASE_STROKE} strokeWidth={1} />
          </G>
        </Svg>
      </View>

      {isHeatmap && heatmapScores ? (
        <View style={styles.legend}>
          {([
            [0, '0'],
            [1, 'Baixo'],
            [2, 'Médio'],
            [3, 'Alto'],
            [4, 'Pico']
          ] as const).map(([tier, label]) => (
            <View key={tier} style={styles.legendItem}>
              <View
                style={[
                  styles.dot,
                  { backgroundColor: HEAT_COLORS[tier].fill, borderColor: HEAT_COLORS[tier].stroke }
                ]}
              />
              <Text style={styles.legendText}>{label}</Text>
            </View>
          ))}
          {selectedMuscle ? (
            <View style={styles.legendItem}>
              <Text style={styles.legendStrong}>
                {getMuscleLabel(selectedMuscle)}:{' '}
              </Text>
              <Text style={styles.legendValue}>
                {formatNumber(heatmapScores[selectedMuscle] || 0, 1)} {unitLabel}
              </Text>
            </View>
          ) : null}
        </View>
      ) : (
        <View style={styles.legend}>
          {primaryLabel ? (
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: PRIMARY_FILL, borderColor: PRIMARY_STROKE }]} />
              <Text style={styles.legendText}>
                <Text style={styles.legendStrong}>Primário: </Text>
                {primaryLabel}
              </Text>
            </View>
          ) : null}
          {secondaryLabels.length ? (
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: SECONDARY_FILL, borderColor: SECONDARY_STROKE }]} />
              <Text style={styles.legendText}>
                <Text style={styles.legendStrong}>Secundários: </Text>
                {secondaryLabels.join(', ')}
              </Text>
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.bgInput,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
    alignItems: 'center'
  },
  svgContainer: {
    width: '100%',
    maxWidth: 320,
    aspectRatio: 280 / 232
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.xs
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: radius.full,
    borderWidth: 1
  },
  legendText: {
    color: colors.textMuted,
    fontSize: 12
  },
  legendStrong: {
    color: colors.text,
    fontWeight: '700',
    fontSize: 12
  },
  legendValue: {
    color: colors.text,
    fontSize: 12,
    fontVariant: ['tabular-nums']
  }
});
