import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import {
  createNavigationContainerRef,
  DarkTheme,
  NavigationContainer,
  type Theme
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { TABS } from '@/core/constants';
import { store, useAppStore } from '@/core/store';
import { ChangelogScreen } from '@/screens/ChangelogScreen';
import { HistoryScreen } from '@/screens/HistoryScreen';
import { HomeScreen } from '@/screens/HomeScreen';
import { PlansScreen } from '@/screens/PlansScreen';
import { SettingsScreen } from '@/screens/SettingsScreen';
import { WorkoutExercisesScreen } from '@/screens/WorkoutExercisesScreen';
import { WorkoutScreen } from '@/screens/WorkoutScreen';
import { colors, NAV_HEIGHT } from '@/theme/tokens';
import type { MainTab } from '@/types/models';

export type RootTabParamList = {
  home: undefined;
  workout: undefined;
  plans: undefined;
  history: undefined;
  settings: undefined;
};

export type RootStackParamList = {
  Tabs: undefined;
  WorkoutExercises: { workoutId: string };
  Changelog: undefined;
};

const Tab = createBottomTabNavigator<RootTabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

const APP_NAV_THEME: Theme = {
  ...DarkTheme,
  dark: true,
  colors: {
    ...DarkTheme.colors,
    primary: colors.primary,
    background: colors.bg,
    card: colors.bgElevated,
    text: colors.text,
    border: colors.border,
    notification: colors.danger
  }
};

function ActiveSessionDot(): React.JSX.Element {
  const pulse = useRef(new Animated.Value(0.65)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 850,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true
        }),
        Animated.timing(pulse, {
          toValue: 0.45,
          duration: 850,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true
        })
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [pulse]);

  return (
    <Animated.View
      style={[
        styles.activeDot,
        {
          opacity: pulse,
          transform: [
            {
              scale: pulse.interpolate({
                inputRange: [0.45, 1],
                outputRange: [0.85, 1.15]
              })
            }
          ]
        }
      ]}
    />
  );
}

function HomeIcon({ color }: { color: string }): React.JSX.Element {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1v-9.5Z"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function WorkoutIcon({ color }: { color: string }): React.JSX.Element {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function PlansIcon({ color }: { color: string }): React.JSX.Element {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Rect
        x={4}
        y={4}
        width={16}
        height={16}
        rx={3}
        stroke={color}
        strokeWidth={1.9}
      />
      <Path
        d="M8 9h8M8 13h8M8 17h5"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function HistoryIcon({ color }: { color: string }): React.JSX.Element {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 19V5M4 19h16M8 15l3.5-4 3 2.5L20 7"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx={20} cy={7} r={1.6} fill={color} />
    </Svg>
  );
}

function SettingsIcon({ color }: { color: string }): React.JSX.Element {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={3.2} stroke={color} strokeWidth={1.9} />
      <Path
        d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

const VALID_TABS: readonly MainTab[] = [
  TABS.HOME,
  TABS.WORKOUT,
  TABS.PLANS,
  TABS.HISTORY,
  TABS.SETTINGS
];

function isValidTab(value: string | undefined): value is MainTab {
  return Boolean(value && (VALID_TABS as readonly string[]).includes(value));
}

function MainTabs(): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const snap = useAppStore();
  const hasActiveSession = Boolean(snap.state.activeSession);
  const bottomPad = Math.max(insets.bottom, 6);

  return (
    <Tab.Navigator
      initialRouteName={TABS.HOME}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.textSubtle,
        tabBarStyle: {
          backgroundColor: colors.bgElevated,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: NAV_HEIGHT + bottomPad,
          paddingTop: 6,
          paddingBottom: bottomPad
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700'
        },
        tabBarItemStyle: {
          minHeight: 44
        }
      }}
      screenListeners={({ route }) => ({
        tabPress: () => {
          if (isValidTab(route.name) && store.ui.tab !== route.name) {
            store.setUI({ tab: route.name });
          }
        }
      })}
    >
      <Tab.Screen
        name={TABS.HOME}
        component={HomeScreen}
        options={{
          tabBarLabel: 'Hoje',
          tabBarIcon: ({ color }) => <HomeIcon color={color} />
        }}
      />
      <Tab.Screen
        name={TABS.WORKOUT}
        component={WorkoutScreen}
        options={{
          tabBarLabel: 'Treino',
          tabBarIcon: ({ color }) => (
            <View style={styles.workoutIconWrap}>
              <WorkoutIcon color={color} />
              {hasActiveSession ? <ActiveSessionDot /> : null}
            </View>
          )
        }}
      />
      <Tab.Screen
        name={TABS.PLANS}
        component={PlansScreen}
        options={{
          tabBarLabel: 'Fichas',
          tabBarIcon: ({ color }) => <PlansIcon color={color} />
        }}
      />
      <Tab.Screen
        name={TABS.HISTORY}
        component={HistoryScreen}
        options={{
          tabBarLabel: 'Evolução',
          tabBarIcon: ({ color }) => <HistoryIcon color={color} />
        }}
      />
      <Tab.Screen
        name={TABS.SETTINGS}
        component={SettingsScreen}
        options={{
          tabBarLabel: 'Ajustes',
          tabBarIcon: ({ color }) => <SettingsIcon color={color} />
        }}
      />
    </Tab.Navigator>
  );
}

export function AppNavigator(): React.JSX.Element {
  const snap = useAppStore();
  const desiredTab = snap.ui.tab;

  // Sincroniza store.ui.tab -> aba ativa do React Navigation
  useEffect(() => {
    if (!navigationRef.isReady()) return;
    if (!isValidTab(desiredTab)) return;

    const rootState = navigationRef.getRootState();
    if (!rootState) return;
    const currentTopRoute = rootState.routes[rootState.index];
    if (currentTopRoute?.name !== 'Tabs') return;

    const tabState = currentTopRoute.state;
    const currentTabName = tabState && typeof tabState.index === 'number'
      ? tabState.routes[tabState.index]?.name
      : TABS.HOME;

    if (currentTabName !== desiredTab) {
      navigationRef.navigate('Tabs', { screen: desiredTab } as never);
    }
  }, [desiredTab]);

  const handleStateChange = (): void => {
    if (!navigationRef.isReady()) return;
    const rootState = navigationRef.getRootState();
    if (!rootState) return;
    const topRoute = rootState.routes[rootState.index];
    if (topRoute?.name === 'Tabs' && topRoute.state && typeof topRoute.state.index === 'number') {
      const activeName = topRoute.state.routes[topRoute.state.index]?.name;
      if (isValidTab(activeName) && store.ui.tab !== activeName) {
        store.setUI({ tab: activeName }, { render: false });
      }
    }
  };

  return (
    <NavigationContainer
      ref={navigationRef}
      theme={APP_NAV_THEME}
      onStateChange={handleStateChange}
      onReady={() => {
        if (isValidTab(store.ui.tab) && store.ui.tab !== TABS.HOME) {
          navigationRef.navigate('Tabs', { screen: store.ui.tab } as never);
        }
      }}
    >
      <Stack.Navigator
        initialRouteName="Tabs"
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
          animation: 'slide_from_right'
        }}
      >
        <Stack.Screen name="Tabs" component={MainTabs} />
        <Stack.Screen name="WorkoutExercises" component={WorkoutExercisesScreen} />
        <Stack.Screen name="Changelog" component={ChangelogScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  workoutIconWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center'
  },
  activeDot: {
    position: 'absolute',
    top: -1,
    right: -4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.gold,
    borderWidth: 1.5,
    borderColor: colors.bgElevated
  }
});
