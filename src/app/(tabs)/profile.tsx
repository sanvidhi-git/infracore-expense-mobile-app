import * as Application from 'expo-application';
import { router } from 'expo-router';
import { Alert, Text } from 'react-native';

import { Button, Card, Row, Screen, SectionTitle } from '@/components/ui';
import { useOutbox } from '@/context/outbox';
import { useBoot, useSession } from '@/context/session';
import { colors } from '@/theme';

export default function Profile() {
  const boot = useBoot();
  const { logout, serverUrl } = useSession();
  const { items } = useOutbox();

  const confirmLogout = () => {
    const warn = items.length
      ? `${items.length} entr${items.length === 1 ? 'y has' : 'ies have'} not been sent yet. They stay on this phone and are sent after you log in again.`
      : 'You will need your password to log in again.';
    Alert.alert('Log out?', warn, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: () => logout() },
    ]);
  };

  return (
    <Screen>
      <Card>
        <Text style={{ fontSize: 20, fontWeight: '800', color: colors.text }}>{boot.full_name}</Text>
        <Text style={{ color: colors.muted }}>{boot.user}</Text>
      </Card>
      <SectionTitle>Employee</SectionTitle>
      <Card>
        <Row label="Company" value={boot.company} />
        <Row label="Employee" value={boot.employee ? `${boot.employee.employee_name} (${boot.employee.name})` : 'Not linked'} />
        <Row label="Designation" value={boot.employee?.designation} />
        <Row label="Department" value={boot.employee?.department} />
        <Row label="Expense approver" value={boot.employee?.expense_approver} />
      </Card>
      <SectionTitle>App</SectionTitle>
      <Card>
        <Row label="Server" value={serverUrl.replace(/^https?:\/\//, '')} />
        <Row label="App version" value={`${Application.nativeApplicationVersion ?? '-'} (${Application.nativeBuildVersion ?? '-'})`} />
        <Row label="Server app version" value={boot.backend_version} />
        <Row label="Waiting to send" value={String(items.length)} />
      </Card>
      {items.length ? <Button title="View unsent entries" variant="secondary" onPress={() => router.push('/outbox')} /> : null}
      <Button title="Log out" variant="danger" onPress={confirmLogout} />
    </Screen>
  );
}
