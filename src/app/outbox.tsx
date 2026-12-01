import { Alert, Image, ScrollView, Text, View } from 'react-native';

import { Badge, Button, Card, Empty, Screen } from '@/components/ui';
import { useOutbox } from '@/context/outbox';
import { itemPhotos } from '@/lib/outbox';
import type { OutboxItem } from '@/lib/types';
import { formatDate, formatMoney } from '@/lib/util';
import { colors, space } from '@/theme';

function title(item: OutboxItem) {
  if (item.kind === 'work') {
    const p = item.payload;
    return `Work update · ${p.project_name || p.project}`;
  }
  const total = item.payload.expenses.reduce((s, e) => s + e.amount, 0);
  return `Expense claim · ${formatMoney(total)}`;
}

export default function Outbox() {
  const { items, syncing, syncNow, retry, discard } = useOutbox();

  const confirmDiscard = (item: OutboxItem) =>
    Alert.alert('Delete this entry?', 'It has not reached ERPNext. Its photos will be deleted from the phone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => discard(item.id) },
    ]);

  return (
    <Screen>
      {items.length === 0 ? <Empty text="Everything has been sent." /> : null}
      {items.length ? <Button title={syncing ? 'Sending…' : 'Send now'} onPress={syncNow} loading={syncing} /> : null}
      {items.map((item) => (
        <Card key={item.id} style={{ marginTop: space.md }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}>
            <Text style={{ fontWeight: '700', color: colors.text, flex: 1 }}>{title(item)}</Text>
            <Badge
              text={item.state === 'failed' ? 'Not sent' : item.state === 'sending' ? 'Sending' : 'Waiting'}
              color={item.state === 'failed' ? colors.danger : colors.warning}
            />
          </View>
          <Text style={{ color: colors.muted, marginTop: 2 }}>Saved {formatDate(item.createdAt.slice(0, 10))}</Text>
          {item.error ? <Text style={{ color: item.state === 'failed' ? colors.danger : colors.muted, marginTop: 6 }}>{item.error}</Text> : null}
          <ScrollView horizontal style={{ marginTop: space.sm }}>
            {itemPhotos(item).map((uri) => (
              <Image key={uri} source={{ uri }} style={{ width: 56, height: 56, borderRadius: 6, marginRight: 6 }} />
            ))}
          </ScrollView>
          {item.state === 'failed' ? (
            <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
              <Button title="Try again" variant="secondary" onPress={() => retry(item.id)} style={{ flex: 1 }} />
              <Button title="Delete" variant="danger" onPress={() => confirmDiscard(item)} style={{ flex: 1 }} />
            </View>
          ) : null}
        </Card>
      ))}
    </Screen>
  );
}
