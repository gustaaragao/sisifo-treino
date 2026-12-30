import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Stop,
  Text as SvgText
} from 'react-native-svg';

import { Badge } from '@/components/ui/Badge';
import { colors, radius, spacing } from '@/theme/tokens';
import { formatNumber } from '@/utils/format';

export interface LineChartPoint {
  label: string;
  fullDate: string;
  value: number;
  isPR?: boolean;
}

export interface LineChartProps {
  title: string;
  points: readonly LineChartPoint[];
  color?: string;
  unit?: string;
  chartId?: string;
}

const CHART_W = 460;
const CHART_H = 205;
const PAD_L = 52;
const PAD_R = 24;
const PAD_T = 18;
const PAD_B = 36;
const INNER_W = CHART_W - PAD_L - PAD_R;
const INNER_H = CHART_H - PAD_T - PAD_B;

export function LineChart({
  title,
  points,
  color = colors.primary,
  unit = 'kg',
  chartId = 'chart'
}: LineChartProps): React.JSX.Element {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const deltaInfo = useMemo(() => {
    if (points.length < 2) return null;
    const first = Number(points[0].value) || 0;
    const last = Number(points[points.length - 1].value) || 0;
    if (first <= 0) return null;
    const pct = Math.round(((last - first) / first) * 1000) / 10;
    const sign = pct > 0 ? '+' : '';
    return {
      text: `${sign}${formatNumber(pct, 1)}%`,
      positive: pct > 0
    };
  }, [points]);

  const geometry = useMemo(() => {
    if (!points.length) return null;

    const values = points.map((p) => Number(p.value) || 0);
    let minV = Math.min(...values);
    let maxV = Math.max(...values);

    if (minV === maxV) {
      minV = Math.max(0, minV - (minV === 0 ? 1 : Math.max(2, minV * 0.15)));
      maxV = maxV + (maxV === 0 ? 10 : Math.max(2, maxV * 0.15));
    } else {
      const span = maxV - minV;
      minV = Math.max(0, minV - span * 0.12);
      maxV = maxV + span * 0.12;
    }

    const coords = points.map((p, idx) => {
      const val = Number(p.value) || 0;
      const x = points.length === 1
        ? PAD_L + INNER_W / 2
        : PAD_L + (idx / (points.length - 1)) * INNER_W;
      const y = PAD_T + INNER_H - ((val - minV) / (maxV - minV)) * INNER_H;
      return { ...p, value: val, x, y, idx };
    });

    const gridLines = [0, 0.5, 1].map((ratio) => {
      const y = PAD_T + INNER_H - ratio * INNER_H;
      const val = minV + ratio * (maxV - minV);
      const label = val >= 1000
        ? `${(val / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}k`
        : formatNumber(val, val < 10 ? 1 : 0);
      return { ratio, y, label };
    });

    const linePath = coords.length > 1
      ? coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ')
      : '';
    const areaPath = coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(PAD_T + INNER_H).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(PAD_T + INNER_H).toFixed(1)} Z`
      : '';

    const xLabelIndices = new Set<number>([0, coords.length - 1]);
    if (coords.length > 2) xLabelIndices.add(Math.floor((coords.length - 1) / 2));
    if (coords.length > 4) {
      xLabelIndices.add(Math.floor((coords.length - 1) * 0.25));
      xLabelIndices.add(Math.floor((coords.length - 1) * 0.75));
    }

    return { coords, gridLines, linePath, areaPath, xLabelIndices };
  }, [points]);

  const activePoint = selectedIndex !== null && geometry?.coords[selectedIndex]
    ? geometry.coords[selectedIndex]
    : null;

  const tooltipText = activePoint
    ? `${activePoint.fullDate}: ${formatNumber(activePoint.value, 1)} ${unit}${activePoint.isPR ? ' (PR)' : ''}`
    : 'Toque nos pontos';

  const safeGradId = `grad-${chartId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {deltaInfo ? (
            <Badge
              label={deltaInfo.text}
              variant={deltaInfo.positive ? 'primary' : 'default'}
              style={styles.deltaBadge}
              textStyle={styles.deltaBadgeText}
            />
          ) : null}
        </View>
        <Text style={styles.tooltip} numberOfLines={1}>
          {tooltipText}
        </Text>
      </View>

      {!geometry ? (
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyText}>Sem dados suficientes ainda.</Text>
        </View>
      ) : (
        <View style={styles.svgWrap}>
          <Svg
            width="100%"
            height="100%"
            viewBox={`0 0 ${CHART_W} ${CHART_H}`}
            accessibilityLabel={`Gráfico de evolução: ${title}`}
          >
            <Defs>
              <LinearGradient id={safeGradId} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor={color} stopOpacity={0.32} />
                <Stop offset="100%" stopColor={color} stopOpacity={0.01} />
              </LinearGradient>
            </Defs>

            {geometry.gridLines.map((gl) => (
              <G key={gl.ratio}>
                <Line
                  x1={PAD_L}
                  y1={gl.y}
                  x2={CHART_W - PAD_R}
                  y2={gl.y}
                  stroke={colors.border}
                  strokeDasharray="4 4"
                  strokeWidth={1}
                />
                <SvgText
                  x={PAD_L - 8}
                  y={gl.y + 4}
                  textAnchor="end"
                  fill={colors.textMuted}
                  fontSize={13}
                >
                  {gl.label}
                </SvgText>
              </G>
            ))}

            {activePoint ? (
              <Line
                x1={activePoint.x}
                y1={PAD_T}
                x2={activePoint.x}
                y2={PAD_T + INNER_H}
                stroke={colors.textSubtle}
                strokeDasharray="3 3"
                strokeWidth={1.2}
                opacity={0.75}
              />
            ) : null}

            {geometry.coords.length > 1 ? (
              <>
                <Path d={geometry.areaPath} fill={`url(#${safeGradId})`} />
                <Path
                  d={geometry.linePath}
                  fill="none"
                  stroke={color}
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </>
            ) : null}

            {geometry.coords.map((c) => {
              if (!geometry.xLabelIndices.has(c.idx)) return null;
              let textAnchor: 'start' | 'middle' | 'end' = 'middle';
              if (geometry.coords.length > 1 && c.idx === 0) textAnchor = 'start';
              else if (geometry.coords.length > 1 && c.idx === geometry.coords.length - 1) {
                textAnchor = 'end';
              }
              return (
                <SvgText
                  key={`xl-${c.idx}`}
                  x={c.x}
                  y={CHART_H - 10}
                  textAnchor={textAnchor}
                  fill={colors.textMuted}
                  fontSize={13}
                >
                  {c.label}
                </SvgText>
              );
            })}

            {geometry.coords.map((c) => {
              const isActive = activePoint?.idx === c.idx;
              return (
                <G key={`pt-${c.idx}`}>
                  {isActive ? (
                    <Circle
                      cx={c.x}
                      cy={c.y}
                      r={10}
                      fill="none"
                      stroke={color}
                      strokeWidth={1.5}
                      opacity={0.85}
                    />
                  ) : null}
                  <Circle
                    cx={c.x}
                    cy={c.y}
                    r={c.isPR ? 6 : 5}
                    fill={c.isPR ? color : colors.bg}
                    stroke={color}
                    strokeWidth={3}
                  />
                  <Circle
                    cx={c.x}
                    cy={c.y}
                    r={22}
                    fill="transparent"
                    onPress={() => setSelectedIndex(c.idx)}
                  />
                </G>
              );
            })}
          </Svg>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm
  },
  header: {
    gap: 4
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  title: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
    flex: 1
  },
  deltaBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2
  },
  deltaBadgeText: {
    fontSize: 11
  },
  tooltip: {
    color: colors.textMuted,
    fontSize: 12,
    fontVariant: ['tabular-nums']
  },
  svgWrap: {
    width: '100%',
    aspectRatio: CHART_W / CHART_H
  },
  emptyWrap: {
    paddingVertical: spacing.xxl,
    alignItems: 'center'
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 13
  }
});
