import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { DAY_NAMES_SHORT, WEEK_ORDER } from '@/core/constants';
import { colors, radius, spacing } from '@/theme/tokens';

export interface WeekStripProps {
  plannedDays: Set<number>;
  doneDays: Set<number>;
  highlightToday?: boolean;
}

export function WeekStrip({
  plannedDays,
  doneDays,
  highlightToday = false
}: WeekStripProps): React.JSX.Element {
  const todayDay = new Date().getDay();

  return (
    <View style={styles.container}>
      {WEEK_ORDER.map((dayIdx) => {
        const isDone = doneDays.has(dayIdx);
        const isPlanned = plannedDays.has(dayIdx);
        const isToday = highlightToday && dayIdx === todayDay;

        return (
          <View
            key={dayIdx}
            accessibilityLabel={`${DAY_NAMES_SHORT[dayIdx]}${isDone ? ', concluído' : isPlanned ? ', planejado' : ''}${isToday ? ', hoje' : ''}`}
            style={[
              styles.dayBox,
              isPlanned && styles.planned,
              isDone && styles.done,
              isToday && styles.today
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.label,
                isPlanned && styles.labelPlanned,
                isDone && styles.labelDone,
                isToday && styles.labelToday
              ]}
            >
              {DAY_NAMES_SHORT[dayIdx]}
            </Text>
            <View
              style={[
                styles.dot,
                isPlanned && styles.dotPlanned,
                isDone && styles.dotDone
              ]}
            />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    gap: spacing.xs + 2
  },
  dayBox: {
    flex: 1,
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bgInput,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.xs + 2
  },
  planned: {
    borderColor: colors.borderStrong,
    backgroundColor: colors.bgSurface
  },
  done: {
    borderColor: colors.primaryBorder,
    backgroundColor: colors.primarySoft
  },
  today: {
    borderColor: colors.text,
    borderWidth: 1.5
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSubtle
  },
  labelPlanned: {
    color: colors.textMuted
  },
  labelDone: {
    color: colors.text,
    fontWeight: '700'
  },
  labelToday: {
    color: colors.text,
    fontWeight: '700'
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: radius.full,
    backgroundColor: 'transparent'
  },
  dotPlanned: {
    backgroundColor: colors.textSubtle
  },
  dotDone: {
    backgroundColor: colors.text
  }
});
