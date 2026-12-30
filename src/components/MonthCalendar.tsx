import React, { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors, radius, spacing, TOUCH_TARGET } from '@/theme/tokens';
import type { WorkoutSession } from '@/types/models';
import { toDateInputValue } from '@/utils/format';

export interface MonthCalendarProps {
  sessions: readonly WorkoutSession[];
  monthOffset: number;
  selectedDate: string;
  onShiftMonth: (delta: number) => void;
  onSelectDate: (dateKey: string) => void;
}

const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
] as const;

const WEEKDAY_HEADERS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'] as const;

interface CalendarDayCell {
  key: string;
  day: number;
  dateKey: string;
  count: number;
  isToday: boolean;
  isSelected: boolean;
}

export function MonthCalendar({
  sessions,
  monthOffset,
  selectedDate,
  onShiftMonth,
  onSelectDate
}: MonthCalendarProps): React.JSX.Element {
  const { year, month, leadingBlanks, dayCells } = useMemo(() => {
    const now = new Date();
    const viewDate = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
    const y = viewDate.getFullYear();
    const m = viewDate.getMonth();
    const todayKey = toDateInputValue(now.toISOString());

    const countsByDate = new Map<string, number>();
    for (const s of sessions) {
      const dt = s.finishedAt || s.startedAt;
      if (!dt) continue;
      const key = toDateInputValue(dt);
      countsByDate.set(key, (countsByDate.get(key) || 0) + 1);
    }

    const firstDayOfWeek = viewDate.getDay();
    const blanks = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1;
    const daysInMonth = new Date(y, m + 1, 0).getDate();

    const days: CalendarDayCell[] = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const dateKey = `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      days.push({
        key: dateKey,
        day,
        dateKey,
        count: countsByDate.get(dateKey) || 0,
        isToday: dateKey === todayKey,
        isSelected: dateKey === selectedDate
      });
    }

    return { year: y, month: m, leadingBlanks: blanks, dayCells: days };
  }, [sessions, monthOffset, selectedDate]);

  const rows = useMemo(() => {
    const slots: Array<CalendarDayCell | null> = [
      ...Array.from({ length: leadingBlanks }, () => null),
      ...dayCells
    ];
    while (slots.length % 7 !== 0) {
      slots.push(null);
    }
    const grouped: Array<Array<CalendarDayCell | null>> = [];
    for (let i = 0; i < slots.length; i += 7) {
      grouped.push(slots.slice(i, i + 7));
    }
    return grouped;
  }, [leadingBlanks, dayCells]);

  const nextDisabled = monthOffset >= 0;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => onShiftMonth(-1)}
          accessibilityRole="button"
          accessibilityLabel="Mês anterior"
          style={styles.navBtn}
        >
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
            <Path
              d="M15 6L9 12L15 18"
              stroke={colors.text}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </TouchableOpacity>

        <Text style={styles.title}>
          {MONTH_NAMES[month]} {year}
        </Text>

        <TouchableOpacity
          activeOpacity={0.75}
          disabled={nextDisabled}
          onPress={() => onShiftMonth(1)}
          accessibilityRole="button"
          accessibilityLabel="Próximo mês"
          accessibilityState={{ disabled: nextDisabled }}
          style={[styles.navBtn, nextDisabled && styles.navBtnDisabled]}
        >
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
            <Path
              d="M9 6L15 12L9 18"
              stroke={colors.text}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </TouchableOpacity>
      </View>

      <View style={styles.weekdaysRow}>
        {WEEKDAY_HEADERS.map((label) => (
          <View key={label} style={styles.weekdayCell}>
            <Text style={styles.weekdayText}>{label}</Text>
          </View>
        ))}
      </View>

      <View style={styles.grid}>
        {rows.map((row, rowIdx) => (
          <View key={`row-${rowIdx}`} style={styles.weekRow}>
            {row.map((cell, colIdx) => {
              if (!cell) {
                return <View key={`blank-${rowIdx}-${colIdx}`} style={styles.cellSlot} />;
              }
              return (
                <TouchableOpacity
                  key={cell.key}
                  activeOpacity={0.75}
                  onPress={() => onSelectDate(cell.dateKey)}
                  accessibilityRole="button"
                  accessibilityLabel={`${cell.day} de ${MONTH_NAMES[month]}${cell.count > 0 ? `, ${cell.count} treino(s)` : ''}`}
                  accessibilityState={{ selected: cell.isSelected }}
                  style={[
                    styles.cellSlot,
                    styles.dayCell,
                    cell.count > 0 && styles.hasSession,
                    cell.isToday && styles.isToday,
                    cell.isSelected && styles.isSelected
                  ]}
                >
                  <Text
                    style={[
                      styles.dayText,
                      cell.count > 0 && styles.dayTextActive,
                      cell.isSelected && styles.dayTextSelected
                    ]}
                  >
                    {cell.day}
                  </Text>
                  <View
                    style={[
                      styles.dot,
                      cell.count > 0 && styles.dotVisible,
                      cell.isSelected && styles.dotSelected
                    ]}
                  />
                </TouchableOpacity>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  navBtn: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bgSurface,
    alignItems: 'center',
    justifyContent: 'center'
  },
  navBtnDisabled: {
    opacity: 0.35
  },
  title: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
    flex: 1
  },
  weekdaysRow: {
    flexDirection: 'row',
    gap: 4
  },
  weekdayCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 2
  },
  weekdayText: {
    color: colors.textSubtle,
    fontSize: 11,
    fontWeight: '600'
  },
  grid: {
    gap: 4
  },
  weekRow: {
    flexDirection: 'row',
    gap: 4
  },
  cellSlot: {
    flex: 1,
    minHeight: TOUCH_TARGET
  },
  dayCell: {
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: colors.bgInput,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3
  },
  hasSession: {
    backgroundColor: colors.bgSurface,
    borderColor: colors.borderStrong
  },
  isToday: {
    borderColor: colors.textMuted
  },
  isSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  dayText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums']
  },
  dayTextActive: {
    color: colors.text,
    fontWeight: '700'
  },
  dayTextSelected: {
    color: colors.onPrimary,
    fontWeight: '700'
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: radius.full,
    backgroundColor: 'transparent'
  },
  dotVisible: {
    backgroundColor: colors.primary
  },
  dotSelected: {
    backgroundColor: colors.onPrimary
  }
});
