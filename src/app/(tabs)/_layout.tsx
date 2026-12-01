import { Tabs } from 'expo-router';
import { Text } from 'react-native';

import { useSession } from '@/context/session';
import { colors } from '@/theme';

function Icon({ glyph, color }: { glyph: string; color: string }) {
  return <Text style={{ fontSize: 20, color }}>{glyph}</Text>;
}

export default function TabsLayout() {
  const { boot } = useSession();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: colors.primaryText,
        headerTitleStyle: { fontWeight: '700' },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Home', tabBarIcon: ({ color }) => <Icon glyph="⌂" color={color} /> }}
      />
      <Tabs.Screen
        name="work"
        options={{ title: 'Work Updates', tabBarLabel: 'Work', tabBarIcon: ({ color }) => <Icon glyph="⛏" color={color} /> }}
      />
      <Tabs.Screen
        name="expenses"
        options={{ title: 'My Expenses', tabBarLabel: 'Expenses', tabBarIcon: ({ color }) => <Icon glyph="₹" color={color} /> }}
      />
      <Tabs.Screen
        name="approvals"
        options={{
          title: 'Approvals',
          href: boot?.can_approve_expenses ? undefined : null,
          tabBarIcon: ({ color }) => <Icon glyph="✓" color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: 'Profile', tabBarIcon: ({ color }) => <Icon glyph="☺" color={color} /> }}
      />
    </Tabs>
  );
}
